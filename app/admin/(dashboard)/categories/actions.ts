"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { renameLinks } from "@/lib/admin/catalog-links";
import { fieldError, validationErrors, type CatalogFormState } from "@/lib/admin/catalog-form";
import { categorySchema, parseCategory, positionTaken, resolveCollectionPosition, type CollectionPosition } from "@/lib/admin/collection-form";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { isCategoryCollectionSlug } from "@/lib/commerce/category-config";
import { syncPageSectionSeoTitleDescription } from "@/lib/admin/storefront-page-seo";
import { storefrontCategoryDatabaseKey } from "@/lib/storefront-pages/config";
import { isDatabaseId } from "@/lib/admin/form";
import { cleanupUnreferencedMediaUrls, MediaUploadError, mergeMediaSubmission, removeStoredMediaFiles, storeMediaFiles, submittedMediaFiles, type StoredMediaAsset } from "@/lib/admin/media";
import { writeAuditLog } from "@/lib/auth/audit";
import { getRequestMetadata } from "@/lib/auth/request";
import { requireAdministrator } from "@/lib/auth/session";
import { executeMutation, selectOne, selectRows } from "@/lib/db/query";
import { withTransaction } from "@/lib/db/transaction";

interface ExistingCategoryRow extends RowDataPacket {
  image_url: string | null;
  path: string;
}

class PositionConflict extends Error {}
class CategoryCollectionError extends Error {}

async function lockCategoryParents(collectionId: string, categoryId: string | null, connection: PoolConnection) {
  // Lock both parents in primary-key order before locking individual categories.
  // This serializes siblings, including two inserts into an empty collection.
  const parents = await selectRows<RowDataPacket & { id: string; slug: string; status: string }>(
    `SELECT CAST(id AS CHAR) AS id, slug, status FROM collections
     WHERE id IN (?, (SELECT collection_id FROM categories WHERE id = ?))
     ORDER BY collections.id FOR UPDATE`,
    [collectionId, categoryId], connection,
  );
  const parent = parents.find(row => row.id === collectionId);
  if (!parent || parent.status === "ARCHIVED" || !isCategoryCollectionSlug(parent.slug)) {
    throw new CategoryCollectionError("Choose an available parent collection.");
  }
  return parent.slug;
}

async function validateAssignedProducts(categoryId: string, collectionId: string, connection: PoolConnection) {
  const outside = await selectOne<RowDataPacket>(
    `SELECT pc.product_id FROM product_categories pc WHERE pc.category_id = ?
     AND NOT EXISTS (SELECT 1 FROM product_collections pcl WHERE pcl.product_id = pc.product_id AND pcl.collection_id = ?) LIMIT 1 FOR UPDATE`,
    [categoryId, collectionId], connection,
  );
  if (outside) throw new CategoryCollectionError("All products assigned to this category must belong to the new parent collection.");
}

function refreshCategoryPages() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/pages");
  revalidatePath("/sitemap.xml");
}

function categorySaveError(error: unknown): CatalogFormState {
  if (error instanceof CategoryCollectionError) return fieldError("collectionId", error.message);
  if (error instanceof MediaUploadError) return fieldError("imageUrl", error.message);
  const duplicate = error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY";
  if (error instanceof PositionConflict || (duplicate && error.message.includes("uq_categories_collection_sort_order"))) {
    return fieldError("sortOrder", positionTaken);
  }
  if (duplicate) return fieldError("slug", "That category URL is already in use in this collection.");
  console.error("Unable to save category", error);
  return { error: "The category couldn’t be saved. Please try again." };
}

async function audit(categoryId: string, action: string, summary: string): Promise<void> {
  const [administrator, metadata] = await Promise.all([requireAdministrator(["OWNER", "MANAGER"]), getRequestMetadata()]);
  await writeAuditLog({ administratorId: administrator.id, action, entityType: "category", entityId: categoryId, summary, ipAddress: metadata.ipAddress });
}

export async function saveCategoryAction(
  id: string | null, _previous: CatalogFormState, formData: FormData,
): Promise<CatalogFormState> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  if (id !== null && !isDatabaseId(id)) return { error: "Invalid category." };
  const parsed = parseCategory(formData);
  if (!parsed.success) return { fieldErrors: validationErrors(parsed.error) };
  const category = parsed.data;
  const written: StoredMediaAsset[] = [];
  let result: { id: string; removed?: string | null };
  try {
    result = await withTransaction(async (connection) => {
      const parentSlug = await lockCategoryParents(category.collectionId, id, connection);
      const existing = id ? await selectOne<ExistingCategoryRow>(
        `SELECT c.image_url, CONCAT(col.slug, '/', c.slug) AS path
         FROM categories c JOIN collections col ON col.id = c.collection_id WHERE c.id = ? FOR UPDATE`,
        [id], connection,
      ) : null;
      if (id && !existing) throw new Error("Category not found.");
      if (id) await validateAssignedProducts(id, category.collectionId, connection);
      const rows = await selectRows<RowDataPacket & CollectionPosition>(
        "SELECT CAST(id AS CHAR) AS id, sort_order FROM categories WHERE collection_id = ? FOR UPDATE",
        [category.collectionId], connection,
      );
      const order = resolveCollectionPosition(rows, category.sortOrder, id ?? undefined);
      if (order === null) throw new PositionConflict();

      const stored = await storeMediaFiles(submittedMediaFiles(formData, "imageUrl"), {
        uploadedBy: administrator.id, connection, expectedType: "image", folder: "categories/images",
        altTexts: [`${category.name} category image`], maximumFiles: 1,
      });
      written.push(...stored);
      const allowed = new Set(existing?.image_url ? [existing.image_url] : []);
      const [imageUrl = null] = mergeMediaSubmission(formData, "imageUrl", stored, allowed);
      const values = [category.collectionId, category.name, category.slug, category.description, imageUrl,
        category.status, order, category.seoTitle, category.seoDescription];
      if (!id || !existing) {
        const inserted = await executeMutation(
          `INSERT INTO categories (collection_id, name, slug, description, image_url, status, sort_order, seo_title, seo_description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, values, connection,
        );
        const categoryId = String(inserted.insertId);
        await syncPageSectionSeoTitleDescription(
          connection,
          storefrontCategoryDatabaseKey(categoryId),
          category.seoTitle,
          category.seoDescription,
        );
        return { id: categoryId };
      }
      await executeMutation(
        `UPDATE categories SET collection_id = ?, name = ?, slug = ?, description = ?, image_url = ?,
         status = ?, sort_order = ?, seo_title = ?, seo_description = ? WHERE id = ?`,
        [...values, id], connection,
      );
      await syncPageSectionSeoTitleDescription(
        connection,
        storefrontCategoryDatabaseKey(id),
        category.seoTitle,
        category.seoDescription,
      );
      const path = `${parentSlug}/${category.slug}`;
      if (path !== existing.path) await renameLinks(connection, existing.path, path);
      return { id, removed: existing.image_url === imageUrl ? null : existing.image_url };
    });
  } catch (error) {
    await removeStoredMediaFiles(written);
    return categorySaveError(error);
  }
  if (result.removed) {
    await cleanupUnreferencedMediaUrls([result.removed]).catch((error) => console.error("Unable to remove replaced category media", error));
  }
  await audit(result.id, id ? "CATEGORY_UPDATE" : "CATEGORY_CREATE", `${id ? "Updated" : "Created"} category ${category.name}`);
  refreshCategoryPages();
  redirect(`/admin/categories/${result.id}?saved=1`);
}

export async function setCategoryStatusAction(categoryId: string, nextStatus: "ACTIVE" | "HIDDEN"): Promise<void> {
  await requireAdministrator(["OWNER", "MANAGER"]);
  if (!isDatabaseId(categoryId) || !categorySchema.shape.status.safeParse(nextStatus).success) return;
  await executeMutation("UPDATE categories SET status = ? WHERE id = ?", [nextStatus, categoryId]);
  await audit(categoryId, "CATEGORY_STATUS_UPDATE", `${nextStatus === "ACTIVE" ? "Activated" : "Hid"} category`);
  refreshCategoryPages();
}
