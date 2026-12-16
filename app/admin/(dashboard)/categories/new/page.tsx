import CatalogGroupForm from "@/components/admin/CatalogGroupForm";
import PageHeader from "@/components/admin/PageHeader";
import { listCollections } from "@/lib/commerce/collection-records";
import { saveCategoryAction } from "../actions";

export default async function NewCategoryPage() {
  const collections = await listCollections("editable");
  return (
    <>
      <PageHeader eyebrow="Catalog" title="Add category" description="Choose a parent collection and set the category’s storefront visibility." />
      <CatalogGroupForm kind="category" collections={collections} action={saveCategoryAction.bind(null, null)} />
    </>
  );
}
