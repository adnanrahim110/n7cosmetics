import BundleHero from "@/components/collections/BundleHero";
import CollectionCatalog from "@/components/collections/CollectionCatalog";
import { collectionDesigns } from "@/components/collections/collection-config";
import { getCollectionPage } from "@/lib/commerce/collections";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  path: "/bundles",
  title: "Fragrance Bundles | N7 Cosmetics",
  description: "Shop six curated N7 Cosmetics fragrance trios, bringing together signature Yusuf Bhai originals and recreation favourites.",
});

export default async function BundlesPage() {
  const collection = await getCollectionPage("bundles");
  const design = collectionDesigns[collection.slug];

  return (
    <>
      <BundleHero content={collection} />
      <CollectionCatalog collection={collection} design={design} />
    </>
  );
}
