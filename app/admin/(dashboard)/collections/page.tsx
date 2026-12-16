import Link from "next/link";
import type { RowDataPacket } from "mysql2/promise";
import { Eye, Pencil, Plus } from "lucide-react";
import AdminThumbnail from "@/components/admin/AdminThumbnail";
import AdminMutationForm from "@/components/admin/AdminMutationForm";
import CatalogStatusActionButton from "@/components/admin/CatalogStatusActionButton";
import { redirect } from "next/navigation";
import { isDatabaseId } from "@/lib/admin/form";
import Notice from "@/components/admin/Notice";
import PageHeader from "@/components/admin/PageHeader";
import StatusBadge from "@/components/admin/StatusBadge";
import { selectRows } from "@/lib/db/query";
import { setCollectionStatusAction } from "./actions";

interface CollectionRow extends RowDataPacket {
  id: string;
  name: string;
  slug: string;
  image_url: string | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  sort_order: number;
  product_count: number;
}

interface CollectionsPageProps {
  searchParams: Promise<{ error?: string; saved?: string; edit?: string }>;
}

export default async function CollectionsPage({ searchParams }: CollectionsPageProps) {
  const [collections, query] = await Promise.all([
    selectRows<CollectionRow>(
      `SELECT CAST(c.id AS CHAR) AS id,
        c.name,
        c.slug,
        c.image_url,
        c.status,
        c.sort_order,
        COUNT(pc.product_id) AS product_count
      FROM collections c
      LEFT JOIN product_collections pc ON pc.collection_id = c.id
      WHERE c.slug NOT IN ('sale', 'bundles')
      GROUP BY c.id
      ORDER BY c.sort_order, c.name`,
    ),
    searchParams,
  ]);
  if (query.edit && isDatabaseId(query.edit)) redirect(`/admin/collections/${query.edit}`);

  return (
    <div>
      <PageHeader
        actions={<Link className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800" href="/admin/collections/new"><Plus size={16} />Add collection</Link>}
        description="Curate product groups for storefront pages and campaigns."
        eyebrow="Catalog"
        title="Collections"
      />
      {query.saved ? <Notice type="success">Collection saved.</Notice> : null}
      {query.error ? <Notice>{query.error === "duplicate" ? "That collection slug is already in use." : query.error === "media" ? "The collection image is invalid or too large. No changes were saved." : query.error === "save" ? "The collection could not be saved. No changes were committed." : "Check the collection values."}</Notice> : null}

      <div className="mt-6 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-medium">Collection</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Products</th>
                <th className="px-4 py-3 font-medium">Sort order</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {collections.map((collection) => (
                <tr className="hover:bg-zinc-50/70" key={collection.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <AdminThumbnail alt={collection.name} src={collection.image_url} />
                      <div className="min-w-0">
                        <Link className="block max-w-72 truncate font-medium text-zinc-950 hover:text-amber-700" href={`/admin/collections/${collection.id}`}>{collection.name}</Link>
                        <p className="mt-1 max-w-72 truncate text-xs text-zinc-600">/{collection.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={collection.status} /></td>
                  <td className="px-4 py-3 text-zinc-600">{collection.product_count}</td>
                  <td className="px-4 py-3 text-zinc-600">{collection.sort_order}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {collection.status === "ACTIVE" ? <Link aria-label={`View ${collection.name} in storefront`} className="grid size-11 place-items-center rounded-md p-2 text-zinc-600 hover:bg-zinc-100 hover:text-amber-700" href={`/${collection.slug}`} target="_blank" title="View storefront"><Eye size={16} /></Link> : null}
                      <Link aria-label={`Edit ${collection.name}`} className="grid size-11 place-items-center rounded-md p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950" href={`/admin/collections/${collection.id}`} title="Edit collection"><Pencil size={16} /></Link>
                      <AdminMutationForm action={setCollectionStatusAction.bind(null, collection.id, collection.status === "ARCHIVED" ? "DRAFT" : "ARCHIVED")} errorMessage="The collection status couldn’t be changed" loadingMessage="Updating collection…" successDescription={collection.status === "ARCHIVED" ? "The collection is available as a draft." : "It is no longer available on the storefront."} successMessage={collection.status === "ARCHIVED" ? "Collection restored" : "Collection archived"} successType={collection.status === "ARCHIVED" ? "success" : "warning"}>
                        <CatalogStatusActionButton action={collection.status === "ARCHIVED" ? "restore" : "archive"} name={collection.name} />
                      </AdminMutationForm>
                    </div>
                  </td>
                </tr>
              ))}
              {!collections.length ? <tr><td className="px-4 py-12 text-center text-zinc-500" colSpan={5}>No collections yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
