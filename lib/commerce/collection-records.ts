import type { RowDataPacket } from "mysql2/promise";
import type { CollectionTemplate } from "../../content/collections";
import { selectOne, selectRows } from "../db/query";
import { hasDatabaseConfig } from "../env";
import { isCategoryCollectionSlug } from "./category-config";

export interface CollectionSummary extends RowDataPacket {
  id: string;
  name: string;
  slug: string;
  image_url: string | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  sort_order: number;
  storefront_template: CollectionTemplate;
}

export interface CollectionRecord extends CollectionSummary {
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
}

const summaryFields = "CAST(id AS CHAR) AS id, name, slug, image_url, status, sort_order, storefront_template";

export async function listCollections(scope: "active" | "editable" | "all" = "active") {
  if (!hasDatabaseConfig()) return [];
  const condition = scope === "active" ? "status = 'ACTIVE'" : scope === "editable" ? "status != 'ARCHIVED'" : "1 = 1";
  const rows = await selectRows<CollectionSummary>(
    `SELECT ${summaryFields} FROM collections WHERE ${condition} ORDER BY sort_order, name`,
  );
  return rows.filter((row) => isCategoryCollectionSlug(row.slug));
}

export async function findCollection(by: "id" | "slug", value: string, scope: "public" | "admin") {
  if (!hasDatabaseConfig() || (by === "slug" ? !isCategoryCollectionSlug(value) : !/^[1-9]\d*$/.test(value))) return null;
  const row = await selectOne<CollectionRecord>(
    `SELECT ${summaryFields}, description, seo_title, seo_description
     FROM collections WHERE ${by === "id" ? "id" : "slug"} = ? ${scope === "public" ? "AND status = 'ACTIVE'" : ""}`,
    [value],
  );
  return row && isCategoryCollectionSlug(row.slug) ? row : null;
}
