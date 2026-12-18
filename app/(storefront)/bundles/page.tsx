import type { Metadata } from "next";
import BundleHero from "@/components/collections/BundleHero";
import CollectionCatalog from "@/components/collections/CollectionCatalog";
import { collectionDesigns } from "@/components/collections/collection-config";
import { getBundlePage, getStorefrontPageSeoByKey } from "@/lib/commerce/collections";
import { pageMetadata } from "@/lib/metadata";
import { bundlePageKey } from "@/lib/storefront-pages/config";
import { defaultBundlesSeo } from "@/lib/storefront-pages/seo";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getStorefrontPageSeoByKey(bundlePageKey);
  return pageMetadata({
    path: "/bundles",
    title: seo.title || defaultBundlesSeo.title,
    description: seo.description || defaultBundlesSeo.description,
    keywords: seo.keywords,
    canonicalUrl: seo.canonicalUrl,
  });
}

export default async function BundlesPage() {
  const collection = await getBundlePage();
  const design = collectionDesigns.bundles;

  return (
    <>
      <BundleHero content={collection} />
      <CollectionCatalog collection={collection} design={design} />
    </>
  );
}
