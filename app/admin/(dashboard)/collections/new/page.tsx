import CatalogGroupForm from "@/components/admin/CatalogGroupForm";
import PageHeader from "@/components/admin/PageHeader";
import { saveCollectionAction } from "../actions";

export default function NewCollectionPage() {
  return (
    <>
      <PageHeader eyebrow="Catalog" title="Add collection" description="Create a storefront collection and choose when to publish it." />
      <CatalogGroupForm kind="collection" action={saveCollectionAction.bind(null, null)} />
    </>
  );
}
