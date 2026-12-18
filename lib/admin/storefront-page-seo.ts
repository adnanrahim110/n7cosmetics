import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { executeMutation, selectOne } from "@/lib/db/query";
import { normalizeStorefrontPageSeo } from "@/lib/storefront-pages/seo";

interface SeoSectionRow extends RowDataPacket {
  content_json: unknown;
}

function parseContentJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

export async function syncPageSectionSeoTitleDescription(
  connection: PoolConnection,
  pageKey: string,
  seoTitle: string | null,
  seoDescription: string | null,
): Promise<void> {
  const existingRow = await selectOne<SeoSectionRow>(
    "SELECT content_json FROM page_sections WHERE page_key = ? AND section_key = 'seo' FOR UPDATE",
    [pageKey],
    connection,
  );
  const existing = normalizeStorefrontPageSeo(parseContentJson(existingRow?.content_json));
  const merged = normalizeStorefrontPageSeo({
    ...existing,
    title: seoTitle ?? "",
    description: seoDescription ?? "",
  });

  const hasContent = Boolean(merged.title || merged.description || merged.keywords || merged.canonicalUrl);
  if (!existingRow && !hasContent) return;

  await executeMutation(
    `INSERT INTO page_sections (page_key, section_key, section_type, display_name, content_json, is_enabled, sort_order)
     VALUES (?, 'seo', 'fixed', 'SEO & meta tags', ?, 1, 30)
     ON DUPLICATE KEY UPDATE section_type = 'fixed', display_name = VALUES(display_name), content_json = VALUES(content_json), is_enabled = 1, sort_order = VALUES(sort_order)`,
    [pageKey, JSON.stringify(merged)],
    connection,
  );
}
