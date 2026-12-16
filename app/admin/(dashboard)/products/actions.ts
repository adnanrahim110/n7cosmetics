"use server";

import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requiresLaunchStock, type ProductStatus } from "@/lib/commerce/product-status";
import { isDatabaseId, slugify } from "@/lib/admin/form";
import { fieldError, validationErrors, type CatalogFormState } from "@/lib/admin/catalog-form";
import {
  launchStockMessage, parseProductForm, primaryImageMessage, productMediaLimit, recreationFieldsSchema, type ParsedProduct,
} from "@/lib/admin/product-form";
import { cleanupUnreferencedMediaUrls, MediaUploadError, mergeMediaSubmission, removeStoredMediaFiles, storeMediaFiles, submittedMediaFiles, type StoredMediaAsset } from "@/lib/admin/media";
import { productListReturnToWithToast } from "@/lib/admin/product-navigation";
import { getGlobalLowStockThreshold } from "@/lib/admin/product-defaults";
import { automatedProductSku } from "@/lib/admin/product-identifiers";
import { CategoryAssignmentError, validateCategoryAssignments } from "@/lib/admin/category-assignment";
import { writeAuditLog } from "@/lib/auth/audit";
import { getRequestMetadata } from "@/lib/auth/request";
import { requireAdministrator } from "@/lib/auth/session";
import { executeMutation, selectOne, selectRows } from "@/lib/db/query";
import { withTransaction } from "@/lib/db/transaction";
import { deleteProductRecord, ProductDeletionError, type DeleteProductResult } from "@/lib/admin/product-deletion";

interface ExistingProductRow extends RowDataPacket {
  status: ProductStatus;
  id: string;
  name: string;
  slug: string;
}

interface ExistingVariantRow extends RowDataPacket {
  id: string;
}

interface ExistingMediaRow extends RowDataPacket {
  url: string;
}

interface SlugRow extends RowDataPacket {
  slug: string;
}

interface RecreationCollectionRow extends RowDataPacket {
  id: string;
}

async function hasRecreationsCollection(collectionIds: string[]): Promise<boolean> {
  if (!collectionIds.length) return false;
  const placeholders = collectionIds.map(() => "?").join(", ");
  const recreation = await selectOne<RecreationCollectionRow>(
    `SELECT CAST(id AS CHAR) AS id
     FROM collections
     WHERE storefront_template = 'recreations' AND id IN (${placeholders})
     LIMIT 1`,
    collectionIds,
  );
  return Boolean(recreation);
}

async function applyCollectionFieldRules(product: ParsedProduct) {
  const isRecreationsProduct = await hasRecreationsCollection(product.collectionIds);
  if (!isRecreationsProduct) return { success: true as const, data: { ...product, inspiredBy: null, productCode: null } };

  const recreationFields = recreationFieldsSchema.safeParse({ inspiredBy: product.inspiredBy ?? "", productCode: product.productCode ?? "" });
  if (!recreationFields.success) return { success: false as const, error: recreationFields.error };
  return { success: true as const, data: { ...product, ...recreationFields.data } };
}

class ProductMediaError extends Error {
  constructor(readonly field: string, message: string) { super(message); }
}

class LaunchStockError extends Error {}

function databaseErrorState(error: unknown): CatalogFormState {
  if (error instanceof LaunchStockError) return fieldError("stockOnHand", error.message);
  if (error instanceof CategoryAssignmentError) return fieldError("categoryIds", error.message);
  if (error instanceof ProductMediaError) return fieldError(error.field, error.message);
  if (typeof error === "object" && error && "code" in error && error.code === "ER_DUP_ENTRY") {
    return fieldError("name", "A product with those details already exists. Try a different name.");
  }
  console.error("Unable to save product", error);
  return { error: "The product could not be saved. Your previous product information is unchanged, so please try again." };
}

async function uniqueProductSlug(name: string, connection: PoolConnection, ignoredProductId?: string): Promise<string> {
  const base = slugify(name) || "product";
  const rows = await selectRows<SlugRow>(
    `SELECT slug FROM products WHERE (slug = ? OR slug LIKE ?) ${ignoredProductId ? "AND id != ?" : ""}`,
    ignoredProductId ? [base, `${base}-%`, ignoredProductId] : [base, `${base}-%`],
    connection,
  );
  const used = new Set(rows.map((row) => row.slug));
  if (!used.has(base)) return base;
  for (let suffix = 2; suffix < 10000; suffix += 1) {
    const candidate = `${base.slice(0, 190 - String(suffix).length - 1)}-${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
  throw new Error("Could not generate a unique product URL.");
}

async function saveProductMedia(
  form: FormData, product: ParsedProduct, uploadedBy: string, connection: PoolConnection, written: StoredMediaAsset[],
  primaryAllowed = new Set<string>(), galleryAllowed = new Set<string>(), videoAllowed = new Set<string>(),
) {
  async function save(field: string, maximumFiles: number, allowed: ReadonlySet<string>) {
    const video = field === "videoMedia";
    try {
      const stored = await storeMediaFiles(submittedMediaFiles(form, field), {
        uploadedBy, connection, maximumFiles, expectedType: video ? "video" : "image",
        folder: video ? "products/videos" : "products/images",
        altTexts: field === "primaryMedia" ? [`${product.name} product image`] : undefined,
      });
      written.push(...stored);
      const urls = mergeMediaSubmission(form, field, stored, allowed);
      if (urls.length > maximumFiles) throw new MediaUploadError(`Choose up to ${maximumFiles} files.`);
      return urls;
    } catch (error) {
      if (error instanceof MediaUploadError) throw new ProductMediaError(field, error.message);
      throw error;
    }
  }
  const primaryUrls = await save("primaryMedia", 1, primaryAllowed);
  if (product.status !== "DRAFT" && primaryUrls.length !== 1) throw new ProductMediaError("primaryMedia", primaryImageMessage);
  const galleryUrls = await save("galleryMedia", 12, galleryAllowed);
  const videoUrls = await save("videoMedia", 6, videoAllowed);
  return { primaryUrls, galleryUrls, videoUrls };
}

async function auditProduct(administratorId: string, action: string, productId: string, summary: string, connection?: PoolConnection): Promise<void> {
  const metadata = await getRequestMetadata();
  await writeAuditLog({ administratorId, action, entityType: "product", entityId: productId, summary, ipAddress: metadata.ipAddress }, connection);
}

export async function createProductAction(returnTo: string, _previousState: CatalogFormState, formData: FormData): Promise<CatalogFormState> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  const parsed = parseProductForm(formData);
  if (!parsed.success) return { fieldErrors: validationErrors(parsed.error) };
  const limitError = productMediaLimit(formData);
  if (limitError) return { fieldErrors: limitError };
  const checked = await applyCollectionFieldRules(parsed.data);
  if (!checked.success) return { fieldErrors: validationErrors(checked.error) };
  const product = checked.data;
  const writtenAssets: StoredMediaAsset[] = [];
  let productId = "";

  try {
    productId = await withTransaction(async (connection) => {
      await validateCategoryAssignments(product.categoryIds, product.collectionIds, connection);
      const slug = await uniqueProductSlug(product.name, connection);
      const lowStockThreshold = await getGlobalLowStockThreshold(connection);
      const { primaryUrls, galleryUrls, videoUrls } = await saveProductMedia(
        formData, product, administrator.id, connection, writtenAssets,
      );

      const created = await executeMutation(
        `INSERT INTO products
           (name, slug, product_type, status, short_description, description, brand, inspired_by, product_code,
            audience, fragrance_notes_json, scent_profile_json, featured, show_concentration, concentration_percentage,
            track_inventory, seo_title, seo_description, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, IF(? = 'ACTIVE', CURRENT_TIMESTAMP(3), NULL))`,
        [product.name, slug, product.productType, product.status, product.shortDescription, product.description,
         product.brand, product.inspiredBy, product.productCode, product.audience, JSON.stringify(product.fragranceNotes), JSON.stringify(product.scentProfile), product.featured,
         product.showConcentration, product.concentrationPercentage, product.seoTitle, product.seoDescription, product.status],
        connection,
      );
      const id = String(created.insertId);
      const sku = automatedProductSku(id);
      await executeMutation(
        `INSERT INTO product_variants
           (product_id, title, sku, price_pence, compare_at_price_pence, cost_pence, stock_on_hand,
            low_stock_threshold, weight_grams, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [id, product.sizeLabel, sku, product.pricePence, product.compareAtPricePence, product.costPence,
         product.stockOnHand, lowStockThreshold, product.weightGrams],
        connection,
      );
      const imageUrls = [...primaryUrls, ...galleryUrls];
      for (const [index, url] of imageUrls.entries()) {
        const alt = index === 0 ? `${product.name} product image` : `${product.name} product gallery image ${index}`;
        await executeMutation("INSERT INTO product_images (product_id, url, alt_text, sort_order) VALUES (?, ?, ?, ?)", [id, url, alt, index], connection);
      }
      for (const [index, url] of videoUrls.entries()) {
        await executeMutation("INSERT INTO product_videos (product_id, url, title, sort_order) VALUES (?, ?, ?, ?)", [id, url, `${product.name} product video ${index + 1}`, index], connection);
      }
      for (const categoryId of product.categoryIds) await executeMutation("INSERT INTO product_categories (product_id, category_id) VALUES (?, ?)", [id, categoryId], connection);
      for (const collectionId of product.collectionIds) await executeMutation("INSERT INTO product_collections (product_id, collection_id) VALUES (?, ?)", [id, collectionId], connection);
      return id;
    });
  } catch (error) {
    await removeStoredMediaFiles(writtenAssets);
    return databaseErrorState(error);
  }

  await auditProduct(administrator.id, "PRODUCT_CREATE", productId, `Created product ${product.name}`);
  revalidatePath("/", "layout");
  revalidatePath("/admin/products");
  revalidatePath("/products");
  redirect(productListReturnToWithToast(returnTo, "product-created"));
}

export async function updateProductAction(productId: string, returnTo: string, _previousState: CatalogFormState, formData: FormData): Promise<CatalogFormState> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  if (!isDatabaseId(productId)) return { error: "This product can no longer be edited. Return to the product list and try again." };
  const parsed = parseProductForm(formData);
  if (!parsed.success) return { fieldErrors: validationErrors(parsed.error) };
  const limitError = productMediaLimit(formData);
  if (limitError) return { fieldErrors: limitError };
  const checked = await applyCollectionFieldRules(parsed.data);
  if (!checked.success) return { fieldErrors: validationErrors(checked.error) };
  const product = checked.data;
  const writtenAssets: StoredMediaAsset[] = [];
  let removedUrls: string[] = [];
  let savedSlug = "";

  try {
    await withTransaction(async (connection) => {
      const existing = await selectOne<ExistingProductRow>("SELECT CAST(id AS CHAR) AS id, name, slug, status FROM products WHERE id = ? AND product_type = 'STANDARD' FOR UPDATE", [productId], connection);
      if (!existing) throw new Error("Product not found.");
      if (requiresLaunchStock(existing.status, product.status) && product.stockOnHand < 1) {
        throw new LaunchStockError(launchStockMessage);
      }
      await validateCategoryAssignments(product.categoryIds, product.collectionIds, connection);
      savedSlug = existing.name === product.name ? existing.slug : await uniqueProductSlug(product.name, connection, productId);
      const sku = automatedProductSku(productId);
      const lowStockThreshold = await getGlobalLowStockThreshold(connection);

      const [existingImages, existingVideos] = await Promise.all([
        selectRows<ExistingMediaRow>("SELECT url FROM product_images WHERE product_id = ? ORDER BY sort_order, id", [productId], connection),
        selectRows<ExistingMediaRow>("SELECT url FROM product_videos WHERE product_id = ? ORDER BY sort_order, id", [productId], connection),
      ]);
      const primaryAllowed = new Set(existingImages.slice(0, 1).map((row) => row.url));
      const galleryAllowed = new Set(existingImages.slice(1).map((row) => row.url));
      const videoAllowed = new Set(existingVideos.map((row) => row.url));

      const { primaryUrls, galleryUrls, videoUrls } = await saveProductMedia(
        formData, product, administrator.id, connection, writtenAssets, primaryAllowed, galleryAllowed, videoAllowed,
      );
      const finalUrls = new Set([...primaryUrls, ...galleryUrls, ...videoUrls]);
      removedUrls = [...existingImages, ...existingVideos].map((row) => row.url).filter((url) => !finalUrls.has(url));

      await executeMutation(
        `UPDATE products SET
           name = ?, slug = ?, product_type = ?, status = ?, short_description = ?, description = ?,
           brand = ?, inspired_by = ?, product_code = ?, audience = ?, fragrance_notes_json = ?, scent_profile_json = ?, featured = ?,
           show_concentration = ?, concentration_percentage = ?, track_inventory = 1, seo_title = ?, seo_description = ?,
           published_at = CASE WHEN ? = 'ACTIVE' THEN COALESCE(published_at, CURRENT_TIMESTAMP(3)) ELSE published_at END
         WHERE id = ?`,
        [product.name, savedSlug, product.productType, product.status, product.shortDescription, product.description,
         product.brand, product.inspiredBy, product.productCode, product.audience, JSON.stringify(product.fragranceNotes), JSON.stringify(product.scentProfile), product.featured,
         product.showConcentration, product.concentrationPercentage, product.seoTitle, product.seoDescription, product.status, productId],
        connection,
      );

      const variant = await selectOne<ExistingVariantRow>("SELECT CAST(id AS CHAR) AS id FROM product_variants WHERE product_id = ? AND is_default = 1 LIMIT 1", [productId], connection);
      if (variant) {
        await executeMutation(
          `UPDATE product_variants SET title = ?, sku = ?, price_pence = ?, compare_at_price_pence = ?, cost_pence = ?,
             stock_on_hand = COALESCE(?, stock_on_hand), low_stock_threshold = ?, weight_grams = ? WHERE id = ?`,
          [product.sizeLabel, sku, product.pricePence, product.compareAtPricePence, product.costPence,
           product.status === "COMING_SOON" ? null : product.stockOnHand, lowStockThreshold, product.weightGrams, variant.id], connection,
        );
      } else {
        await executeMutation(
          `INSERT INTO product_variants
             (product_id, title, sku, price_pence, compare_at_price_pence, cost_pence, stock_on_hand, low_stock_threshold, weight_grams, is_default)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [productId, product.sizeLabel, sku, product.pricePence, product.compareAtPricePence, product.costPence,
           product.stockOnHand, lowStockThreshold, product.weightGrams], connection,
        );
      }

      await executeMutation("DELETE FROM product_categories WHERE product_id = ?", [productId], connection);
      await executeMutation("DELETE FROM product_collections WHERE product_id = ?", [productId], connection);
      await executeMutation("DELETE FROM product_images WHERE product_id = ?", [productId], connection);
      await executeMutation("DELETE FROM product_videos WHERE product_id = ?", [productId], connection);
      for (const categoryId of product.categoryIds) await executeMutation("INSERT INTO product_categories (product_id, category_id) VALUES (?, ?)", [productId, categoryId], connection);
      for (const collectionId of product.collectionIds) await executeMutation("INSERT INTO product_collections (product_id, collection_id) VALUES (?, ?)", [productId, collectionId], connection);
      const imageUrls = [...primaryUrls, ...galleryUrls];
      for (const [index, url] of imageUrls.entries()) {
        const alt = index === 0 ? `${product.name} product image` : `${product.name} product gallery image ${index}`;
        await executeMutation("INSERT INTO product_images (product_id, url, alt_text, sort_order) VALUES (?, ?, ?, ?)", [productId, url, alt, index], connection);
      }
      for (const [index, url] of videoUrls.entries()) {
        await executeMutation("INSERT INTO product_videos (product_id, url, title, sort_order) VALUES (?, ?, ?, ?)", [productId, url, `${product.name} product video ${index + 1}`, index], connection);
      }
    });
  } catch (error) {
    await removeStoredMediaFiles(writtenAssets);
    return databaseErrorState(error);
  }

  await cleanupUnreferencedMediaUrls(removedUrls).catch((error) => console.error("Unable to remove replaced product media", error));
  await auditProduct(administrator.id, "PRODUCT_UPDATE", productId, `Updated product ${product.name}`);
  revalidatePath("/", "layout");
  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath(`/products/${savedSlug}`);
  redirect(productListReturnToWithToast(returnTo, "product-updated"));
}

export async function archiveProductAction(productId: string): Promise<void> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  if (!isDatabaseId(productId)) throw new Error("Invalid product ID.");
  await withTransaction(async (connection) => {
    const product = await selectOne<ExistingProductRow>("SELECT name FROM products WHERE id = ? AND product_type = 'STANDARD' FOR UPDATE", [productId], connection);
    if (!product) throw new Error("Product not found.");
    await executeMutation("UPDATE products SET status = 'ARCHIVED' WHERE id = ?", [productId], connection);
    await auditProduct(administrator.id, "PRODUCT_ARCHIVE", productId, `Archived product ${product.name}`, connection);
  });
  revalidatePath("/", "layout");
}

export async function deleteProductAction(productId: string): Promise<DeleteProductResult> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  const metadata = await getRequestMetadata();
  try {
    await withTransaction(async (connection) => {
      const product = await deleteProductRecord(productId, connection);
      await writeAuditLog({
        administratorId: administrator.id,
        action: "PRODUCT_DELETE",
        entityType: "product",
        entityId: productId,
        summary: `Deleted product ${product.name}`,
        metadata: { slug: product.slug },
        ipAddress: metadata.ipAddress,
      }, connection);
    });
  } catch (error) {
    if (error instanceof ProductDeletionError) return { success: false, message: error.message, canSoftDelete: error.canSoftDelete };
    console.error("Unable to delete product", error);
    return { success: false, message: "The product could not be deleted. Nothing was changed. Please try again." };
  }
  revalidatePath("/", "layout");
  return { success: true };
}
