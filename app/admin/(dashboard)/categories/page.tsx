import Link from "next/link";
import type { RowDataPacket } from "mysql2/promise";
import { ArrowUpRight, Pencil, PencilLine, Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { isDatabaseId } from "@/lib/admin/form";
import { categoryHref } from "@/lib/commerce/category-config";
import AdminThumbnail from "@/components/admin/AdminThumbnail";
import AdminMutationForm from "@/components/admin/AdminMutationForm";
import CatalogStatusActionButton from "@/components/admin/CatalogStatusActionButton";
import PageHeader from "@/components/admin/PageHeader";
import StatusBadge from "@/components/admin/StatusBadge";
import { selectRows } from "@/lib/db/query";
import { setCategoryStatusAction } from "./actions";

interface CategoryRow extends RowDataPacket {
  id: string;
  collection_name: string;
  collection_status: string;
  collection_slug: string;
  name: string;
  slug: string;
  image_url: string | null;
  status: "ACTIVE" | "HIDDEN";
  sort_order: number;
  product_count: number;
}

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams;
  if (edit && isDatabaseId(edit)) redirect(`/admin/categories/${edit}`);
  const categories = await selectRows<CategoryRow>(
    `SELECT CAST(c.id AS CHAR) AS id,
      col.name AS collection_name,
      col.status AS collection_status,
      col.slug AS collection_slug,
      c.name,
      c.slug,
      c.image_url,
      c.status,
      c.sort_order,
      COUNT(pc.product_id) AS product_count
    FROM categories c
    INNER JOIN collections col ON col.id = c.collection_id
    LEFT JOIN product_categories pc ON pc.category_id = c.id
    GROUP BY c.id, col.name, col.slug, col.status
    ORDER BY col.sort_order, col.name, c.sort_order, c.name`,
  );

  return (
    <div>
      <PageHeader
        actions={<Link className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800" href="/admin/categories/new"><Plus size={16} />Add category</Link>}
        description="Manage categories inside collections, then edit their storefront pages with the collection page editor."
        eyebrow="Catalog"
        title="Categories"
      />

      <div className="mt-7 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Collection</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Products</th>
                <th className="px-4 py-3 font-medium">Sort order</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {categories.map((category) => (
                <tr className="hover:bg-zinc-50/70" key={category.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <AdminThumbnail alt={category.name} src={category.image_url} />
                      <div className="min-w-0">
                        <Link className="block max-w-72 truncate font-medium text-zinc-950 hover:text-amber-700" href={`/admin/categories/${category.id}`}>{category.name}</Link>
                        <p className="mt-0.5 max-w-72 truncate text-xs text-zinc-400">{categoryHref(category.collection_slug, category.slug)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-zinc-600">{category.collection_name}</td>
                  <td className="px-4 py-3"><StatusBadge status={category.status} /></td>
                  <td className="px-4 py-3 text-zinc-600">{category.product_count}</td>
                  <td className="px-4 py-3 text-zinc-600">{category.sort_order}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {category.collection_status !== "ARCHIVED" && <Link aria-label={`Edit ${category.name} page`} className="grid size-11 place-items-center rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950" href={`/admin/pages/category-${category.id}`} title="Edit page"><PencilLine size={16} /></Link>}
                      {category.status === "ACTIVE" && category.collection_status === "ACTIVE" && <Link aria-label={`View ${category.name} page`} className="grid size-11 place-items-center rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950" href={categoryHref(category.collection_slug, category.slug)} target="_blank" title="View page"><ArrowUpRight size={16} /></Link>}
                      <Link aria-label={`Edit ${category.name}`} className="grid size-11 place-items-center rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950" href={`/admin/categories/${category.id}`} title="Edit category"><Pencil size={16} /></Link>
                      <AdminMutationForm action={setCategoryStatusAction.bind(null, category.id, category.status === "ACTIVE" ? "HIDDEN" : "ACTIVE")} errorMessage="The category visibility couldn’t be changed" loadingMessage="Updating category…" successDescription={category.status === "ACTIVE" ? "Customers can no longer see this category." : "Customers can now see this category."} successMessage={category.status === "ACTIVE" ? "Category hidden" : "Category activated"} successType={category.status === "ACTIVE" ? "warning" : "success"}>
                        <CatalogStatusActionButton action={category.status === "ACTIVE" ? "hide" : "activate"} name={category.name} />
                      </AdminMutationForm>
                    </div>
                  </td>
                </tr>
              ))}
              {!categories.length ? <tr><td className="px-4 py-12 text-center text-zinc-500" colSpan={6}>No categories yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
