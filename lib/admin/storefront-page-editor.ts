import { getSale } from "@/lib/admin/sales";
import { findCollection } from "@/lib/commerce/collection-records";
import { getCategoryById } from "@/lib/commerce/categories";
import { categoryHref } from "@/lib/commerce/category-config";
import {
  defaultCategoryPageConfiguration,
  defaultSalePageConfiguration,
  bundlePageKey,
  defaultCollectionPageConfiguration,
  emptyStorefrontPageConfiguration,
  storefrontCollectionDatabaseKey,
  storefrontSaleDatabaseKey,
  storefrontCategoryDatabaseKey,
  type StorefrontPageConfiguration,
} from "@/lib/storefront-pages/config";

export interface StorefrontPageEditorTarget {
  kind: "collection" | "bundles" | "sale" | "category";
  editorSlug: string;
  databaseKey: string;
  name: string;
  path: string;
  live: boolean;
  collectionId?: string;
  saleId?: string;
  categoryId?: string;
  entityName?: string;
  collectionName?: string;
  entityDescription?: string | null;
  syncedSeo?: {
    title: string;
    description: string;
  };
  defaultConfiguration: StorefrontPageConfiguration;
}

export function pageProductFilter(target: StorefrontPageEditorTarget) {
  if (target.saleId) return {
    condition: "AND EXISTS (SELECT 1 FROM sale_products sp WHERE sp.product_id = p.id AND sp.sale_id = ?)",
    values: [target.saleId],
  };
  if (target.categoryId) return {
    condition: `AND EXISTS (SELECT 1 FROM product_categories pc
      INNER JOIN categories c ON c.id = pc.category_id
      INNER JOIN product_collections pcl ON pcl.product_id = pc.product_id AND pcl.collection_id = c.collection_id
      WHERE pc.product_id = p.id AND c.id = ?)`,
    values: [target.categoryId],
  };
  if (target.collectionId) return {
    condition: "AND p.product_type = 'STANDARD' AND EXISTS (SELECT 1 FROM product_collections pc WHERE pc.product_id = p.id AND pc.collection_id = ?)",
    values: [target.collectionId],
  };
  return { condition: "", values: [] };
}

export function salePageEditorSlug(saleId: string): string {
  return `sale-${saleId}`;
}

export async function resolveStorefrontPageEditorTarget(
  value: string,
): Promise<StorefrontPageEditorTarget | null> {
  if (value === "bundles") {
    return {
      kind: "bundles", editorSlug: value, databaseKey: bundlePageKey,
      name: "Bundles", path: "/bundles", live: true,
      defaultConfiguration: emptyStorefrontPageConfiguration(),
    };
  }

  const collectionId = value.match(/^collection-([1-9]\d*)$/)?.[1];
  // Continue to resolve existing admin bookmarks by slug.
  if (collectionId || !/^(sale|category)-[1-9]\d*$/.test(value)) {
    const collection = await findCollection(collectionId ? "id" : "slug", collectionId ?? value, "admin");
    if (!collection || collection.status === "ARCHIVED") return null;
    return {
      kind: "collection", editorSlug: `collection-${collection.id}`,
      databaseKey: storefrontCollectionDatabaseKey(collection.id),
      collectionId: collection.id, name: collection.name, path: `/${collection.slug}`,
      live: collection.status === "ACTIVE",
      entityName: collection.name,
      entityDescription: collection.description,
      syncedSeo: {
        title: collection.seo_title ?? "",
        description: collection.seo_description ?? "",
      },
      defaultConfiguration: defaultCollectionPageConfiguration(
        collection.name,
        collection.description,
        collection.seo_title,
        collection.seo_description,
      ),
    };
  }

  const categoryId = value.match(/^category-([1-9]\d*)$/)?.[1];
  if (categoryId) {
    const category = await getCategoryById(categoryId);
    if (!category || category.collection_status === "ARCHIVED") return null;
    return {
      kind: "category", editorSlug: value,
      databaseKey: storefrontCategoryDatabaseKey(category.id),
      name: `${category.collection_name} / ${category.name}`,
      path: categoryHref(category.collection_slug, category.slug),
      categoryId: category.id, live: category.status === "ACTIVE" && category.collection_status === "ACTIVE",
      entityName: category.name,
      collectionName: category.collection_name,
      entityDescription: category.description,
      syncedSeo: {
        title: category.seo_title ?? "",
        description: category.seo_description ?? "",
      },
      defaultConfiguration: defaultCategoryPageConfiguration(
        category.name,
        category.collection_name,
        category.description,
        category.seo_title,
        category.seo_description,
      ),
    };
  }

  const saleId = value.match(/^sale-([1-9]\d*)$/)?.[1];
  if (!saleId) return null;
  const sale = await getSale(saleId);
  if (!sale || sale.status === "ARCHIVED") return null;
  return {
    kind: "sale",
    editorSlug: value,
    databaseKey: storefrontSaleDatabaseKey(saleId),
    name: sale.name,
    path: `/sale/${sale.slug}`,
    saleId,
    live: sale.status === "ACTIVE",
    defaultConfiguration: defaultSalePageConfiguration(
      sale.name,
      sale.buy_quantity,
      sale.free_quantity,
    ),
  };
}
