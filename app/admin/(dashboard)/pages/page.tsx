import type { RowDataPacket } from "mysql2/promise";
import { ArrowUpRight, BadgePercent, Blend, Crown, Gem, House, Layers3, PackageOpen, PencilLine } from "lucide-react";
import Link from "next/link";
import PageHeader from "@/components/admin/PageHeader";
import { selectRows } from "@/lib/db/query";
import { listCollections } from "@/lib/commerce/collection-records";
import { categoryHref, isCategoryCollectionSlug } from "@/lib/commerce/category-config";

interface SalePageRow extends RowDataPacket { id: string; name: string; slug: string; status: "DRAFT" | "ACTIVE" }
interface CategoryPageRow extends RowDataPacket { id: string; name: string; slug: string; status: string; collection_name: string; collection_slug: string; collection_status: string }

const iconByTemplate = {
  n7: Gem,
  recreations: Blend,
  "yusuf-bhai-originals": Crown,
  "premium-collection": Layers3,
  standard: Layers3,
} as const;

const fixedPages = [
  {
    name: "Homepage",
    description: "Manage the storefront hero, featured edits, storytelling sections, reviews, header, and footer.",
    editorPath: "/admin/homepage",
    storefrontPath: "/",
    Icon: House,
    note: "Existing editor",
  },
  {
    name: "Bundles",
    description: "Manage the hero and catalogue content for fragrance bundles.",
    editorPath: "/admin/pages/bundles",
    storefrontPath: "/bundles",
    Icon: PackageOpen,
    note: "Hero · Detail · SEO",
  },
];

export default async function PagesPage() {
  const [collections, sales, categories] = await Promise.all([listCollections("editable"), selectRows<SalePageRow>(
    `SELECT CAST(id AS CHAR) AS id, name, slug, status
     FROM sales WHERE status != 'ARCHIVED' ORDER BY (status = 'ACTIVE') DESC, sort_order, created_at`,
  ), selectRows<CategoryPageRow>(
    `SELECT CAST(c.id AS CHAR) AS id, c.name, c.slug, c.status, col.name AS collection_name,
       col.slug AS collection_slug, col.status AS collection_status
     FROM categories c INNER JOIN collections col ON col.id = c.collection_id
     WHERE col.status != 'ARCHIVED'
     ORDER BY col.sort_order, col.name, c.sort_order, c.name`,
  )]);
  const pages = [
    ...fixedPages,
    ...collections.map((collection) => ({
      name: collection.name,
      description: "Manage the collection hero, featured products, detail section and coming-soon content.",
      editorPath: `/admin/pages/collection-${collection.id}`,
      storefrontPath: collection.status === "ACTIVE" ? `/${collection.slug}` : null,
      Icon: iconByTemplate[collection.storefront_template],
      note: collection.status === "ACTIVE" ? "Collection · Live" : "Collection · Draft",
    })),
    ...categories.filter((category) => isCategoryCollectionSlug(category.collection_slug)).map((category) => ({
      name: `${category.collection_name} / ${category.name}`,
      description: "Manage this category’s hero, featured products, detail section, and coming-soon content.",
      editorPath: `/admin/pages/category-${category.id}`,
      storefrontPath: category.status === "ACTIVE" && category.collection_status === "ACTIVE" ? categoryHref(category.collection_slug, category.slug) : null,
      Icon: Layers3,
      note: category.status === "ACTIVE" && category.collection_status === "ACTIVE" ? "Category · Live" : "Category · Hidden",
    })),
    ...sales.map((sale) => ({
      name: sale.name,
      description: "Manage the editorial presentation and qualifying product curation for this sale on the shared Sale page.",
      editorPath: `/admin/pages/sale-${sale.id}`,
      storefrontPath: `/sale/${sale.slug}`,
      Icon: BadgePercent,
      note: sale.status === "ACTIVE" ? "Sale · Live" : "Sale · Draft",
    })),
  ];
  return (
    <div className="max-w-6xl">
      <PageHeader
        description="Choose a storefront page to manage its page-specific content and product curation. Storefront layouts, styling, and motion remain fixed."
        eyebrow="Storefront"
        title="Pages"
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {pages.map(({ name, description, editorPath, storefrontPath, Icon, note }) => (
          <article className="group flex min-h-64 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm hover:border-zinc-300 hover:shadow-md" key={editorPath}>
            <div className="flex items-start justify-between gap-4 border-b border-zinc-100 bg-[linear-gradient(135deg,#fff_0%,#faf7f0_100%)] p-5">
              <span className="grid size-11 place-items-center rounded-xl border border-amber-100 bg-amber-50 text-amber-800 shadow-sm">
                <Icon aria-hidden="true" size={20} strokeWidth={1.7} />
              </span>
              {storefrontPath ? <Link
                aria-label={`View ${name} on the storefront`}
                className="grid size-11 place-items-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-4"
                href={storefrontPath}
                target="_blank"
              >
                <ArrowUpRight aria-hidden="true" size={16} />
              </Link> : null}
            </div>
            <div className="flex flex-1 flex-col p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.19em] text-amber-700">{note}</p>
              <h2 className="mt-2 text-lg font-semibold wrap-anywhere text-zinc-950">{name}</h2>
              <p className="mt-2 flex-1 text-sm leading-6 text-zinc-500">{description}</p>
              <Link className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-zinc-950 group-hover:text-amber-800 focus-visible:outline-2 focus-visible:outline-offset-4" href={editorPath}>
                <PencilLine aria-hidden="true" size={15} />
                Edit page
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
