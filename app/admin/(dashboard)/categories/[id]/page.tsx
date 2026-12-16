import Link from "next/link";
import { notFound } from "next/navigation";
import CatalogGroupForm from "@/components/admin/CatalogGroupForm";
import PageHeader from "@/components/admin/PageHeader";
import { getCategoryById } from "@/lib/commerce/categories";
import { listCollections } from "@/lib/commerce/collection-records";
import { saveCategoryAction } from "../actions";

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [category, collections] = await Promise.all([getCategoryById(id), listCollections("editable")]);
  if (!category) notFound();
  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title={category.name}
        description="Edit category details, display order and storefront visibility."
        actions={category.collection_status !== "ARCHIVED" && (
          <Link className="inline-flex min-h-11 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-4" href={`/admin/pages/category-${id}`}>Edit page content</Link>
        )}
      />
      <CatalogGroupForm key={`${id}-${category.updated_at}`} kind="category" category={category} collections={collections} action={saveCategoryAction.bind(null, id)} />
    </>
  );
}
