import { Search } from "lucide-react";
import { useState } from "react";
import { CatalogInput, CatalogTextarea } from "./CatalogFields";
import SectionHeader from "./CatalogSectionHeader";

interface Props {
  kind: "product" | "collection" | "category";
  title?: string | null;
  description?: string | null;
  name: string;
  summary: string;
  path: string;
}

export default function CatalogSeoFields({ kind, title, description, name, summary, path }: Props) {
  const [seoTitle, setSeoTitle] = useState(title ?? "");
  const [seoDescription, setSeoDescription] = useState(description ?? "");
  const isProduct = kind === "product";
  const titleLimit = isProduct ? 70 : 190;
  const descriptionLimit = isProduct ? 160 : 320;
  const fallback = isProduct ? "Product title" : kind === "category" ? "Category title" : "Collection title";
  return (
    <section className="min-w-0 space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
      <SectionHeader description={`Control how this ${kind} appears in search results.`} icon={Search} title="Search engine visibility" />
      <div className="grid gap-5 lg:grid-cols-2">
        <label className="block text-sm font-medium text-zinc-700">SEO title
          <CatalogInput maxLength={titleLimit} name="seoTitle" onChange={(event) => setSeoTitle(event.target.value)} placeholder={name || fallback} value={seoTitle} />
          <span className="mt-1 block text-right text-xs font-normal text-zinc-600">{seoTitle.length}/{titleLimit}</span>
        </label>
        <label className="block text-sm font-medium text-zinc-700">Meta description
          <CatalogTextarea maxLength={descriptionLimit} name="seoDescription" onChange={(event) => setSeoDescription(event.target.value)} placeholder={`Describe this ${kind} for search results.`} rows={3} value={seoDescription} />
          <span className="mt-1 block text-right text-xs font-normal text-zinc-600">{seoDescription.length}/{descriptionLimit}</span>
        </label>
      </div>
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 wrap-anywhere">
        <p className="text-sm text-blue-700">{seoTitle || `${name || fallback} | N7 Cosmetics`}</p>
        <p className="mt-1 text-xs text-emerald-800">n7cosmetics.co.uk{path}</p>
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-600">{seoDescription || summary || `Your ${kind} description will appear here.`}</p>
      </div>
    </section>
  );
}
