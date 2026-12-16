import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { isCategoryCollectionSlug } from "@/lib/commerce/category-config";
import { collectionPageHref } from "@/lib/commerce/collection-pagination";
import { selectOne } from "@/lib/db/query";
import { hasDatabaseConfig } from "@/lib/env";
import type { RowDataPacket } from "mysql2/promise";

// The original templates retain their old URL names. Follow legacy links only
// when no collection owns that URL and the destination is still published.
const renamedCollection = cache(async (slug: string) => {
  if (!hasDatabaseConfig() || !isCategoryCollectionSlug(slug) || slug === "standard") return null;
  return selectOne<RowDataPacket & { slug: string }>(
    `SELECT slug FROM collections
     WHERE storefront_template = ? AND status = 'ACTIVE'
       AND NOT EXISTS (SELECT 1 FROM collections WHERE slug = ?)
     LIMIT 1`, [slug, slug],
  );
});

export async function missingCollection(slug: string, category?: string, page = 1): Promise<never> {
  const renamed = await renamedCollection(slug);
  if (!renamed || !isCategoryCollectionSlug(renamed.slug)) notFound();
  const path = `/${renamed.slug}`;
  redirect(category ? `${path}/${encodeURIComponent(category)}` : collectionPageHref(path, page));
}
