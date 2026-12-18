import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cache } from "react";
import CollectionCatalog from "@/components/collections/CollectionCatalog";
import CollectionHero from "@/components/collections/CollectionHero";
import { collectionDesign } from "@/components/collections/collection-config";
import { getCollectionPage } from "@/lib/commerce/collections";
import { collectionPageHref, collectionPageNumber, collectionPagination } from "@/lib/commerce/collection-pagination";
import { pageMetadata } from "@/lib/metadata";
import { missingCollection } from "./missing-collection";

interface PageProps {
  params: Promise<{ collectionSlug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}

const loadCollection = cache(getCollectionPage);

async function resolvePage({ params, searchParams }: PageProps) {
  const [{ collectionSlug }, query] = await Promise.all([params, searchParams]);
  const page = await loadCollection(collectionSlug);
  const requested = collectionPageNumber(query.page);
  if (!page) return missingCollection(collectionSlug, undefined, requested);
  const pagination = page.record.storefront_template === "recreations"
    ? collectionPagination(page.collection.products.length, requested)
    : undefined;
  const path = collectionPageHref(`/${page.record.slug}`, pagination?.page ?? 1);
  return { ...page, pagination, requested, path };
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { record, collection, pagination, path } = await resolvePage(props);
  const seo = collection.pageConfiguration.seo;
  const baseTitle = record.seo_title || seo.title || `${record.name} | N7 Cosmetics`;
  const title = pagination && pagination.page > 1
    ? baseTitle.replace(/( \| N7 Cosmetics)?$/, ` – Page ${pagination.page}$1`)
    : baseTitle;
  const description = record.seo_description || seo.description || record.description?.slice(0, 320) ||
    collection.intro.slice(0, 320) || `Explore ${record.name} at N7 Cosmetics.`;
  const image = record.storefront_template === "recreations"
    ? { url: "/imgs/products/5.png", alt: "Yusuf Bhai recreation fragrance bottle with a black cap and gold collar", width: 1024, height: 1536 }
    : record.storefront_template === "standard" && record.image_url
      ? { url: record.image_url, alt: record.name }
      : undefined;
  return pageMetadata({
    path,
    title,
    description,
    keywords: seo.keywords,
    canonicalUrl: pagination && pagination.page > 1 ? undefined : seo.canonicalUrl,
    image,
  });
}

export default async function CollectionPage(props: PageProps) {
  const { record, collection, pagination, requested, path } = await resolvePage(props);
  if (pagination && requested !== pagination.page) redirect(path);
  const design = collectionDesign(record.storefront_template);
  return (
    <>
      <CollectionHero content={collection} design={design} variant="n7" />
      <CollectionCatalog collection={collection} design={design} pagination={pagination} />
    </>
  );
}
