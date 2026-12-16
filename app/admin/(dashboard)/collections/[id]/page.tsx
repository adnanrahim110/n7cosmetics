import Link from "next/link";
import { notFound } from "next/navigation";
import CatalogGroupForm from "@/components/admin/CatalogGroupForm";
import PageHeader from "@/components/admin/PageHeader";
import { findCollection } from "@/lib/commerce/collection-records";
import { saveCollectionAction } from "../actions";

export default async function EditCollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const collection = await findCollection("id", id, "admin");
  if (!collection) notFound();
  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title={collection.name}
        description="Edit collection details, display order and publishing status."
        actions={collection.status !== "ARCHIVED" && (
          <Link className="inline-flex min-h-11 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-4" href={`/admin/pages/collection-${id}`}>Edit page content</Link>
        )}
      />
      <CatalogGroupForm kind="collection" key={id} collection={collection} action={saveCollectionAction.bind(null, id)} />
    </>
  );
}
