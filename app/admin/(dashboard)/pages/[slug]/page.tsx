import { visibleProductSql } from "@/lib/commerce/product-status";
import type { RowDataPacket } from "mysql2/promise";
import { ArrowLeft, ArrowUpRight, Images, LayoutTemplate, Search } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import CustomSelect, { type CustomSelectOption } from "@/components/admin/CustomSelect";
import Notice from "@/components/admin/Notice";
import PageHeader from "@/components/admin/PageHeader";
import StorefrontComingSoonEditor from "@/components/admin/StorefrontComingSoonEditor";
import StorefrontPageSection from "@/components/admin/StorefrontPageSection";
import StorefrontPageSeoFields from "@/components/admin/StorefrontPageSeoFields";
import { pageProductFilter, resolveStorefrontPageEditorTarget } from "@/lib/admin/storefront-page-editor";
import { getStorefrontPageConfigurationByKey } from "@/lib/commerce/collections";
import { selectRows } from "@/lib/db/query";
import { defaultBundlesSeo } from "@/lib/storefront-pages/seo";
import { saveStorefrontPageDetailAction, saveStorefrontPageHeroAction, saveStorefrontPageSeoAction } from "./actions";

interface ProductOptionRow extends RowDataPacket {
  id: string;
  name: string;
  sku: string | null;
  image_url: string | null;
}

const input = "mt-1 w-full rounded-md border border-zinc-300 bg-white px-2.5 py-2 text-sm leading-5 outline-none transition focus:border-amber-700 focus:ring-2 focus:ring-amber-100";
const label = "block text-[13px] font-medium leading-5 text-zinc-700";

export default async function StorefrontPageEditor({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const target = await resolveStorefrontPageEditorTarget(slug);
  if (!target) notFound();

  const filter = pageProductFilter(target);
  const [configuration, products] = await Promise.all([
    getStorefrontPageConfigurationByKey(target.databaseKey, target.defaultConfiguration),
    selectRows<ProductOptionRow>(
      `SELECT CAST(p.id AS CHAR) AS id, p.name, v.sku,
         (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.sort_order, pi.id LIMIT 1) AS image_url
       FROM products p
       LEFT JOIN product_variants v ON v.product_id = p.id AND v.is_default = 1
       WHERE ${visibleProductSql}
         ${filter.condition}
       ORDER BY p.name`,
      filter.values,
    ),
  ]);
  const productOptions: CustomSelectOption[] = products.map((product) => ({
    value: product.id,
    label: product.name,
    description: product.sku ?? undefined,
    mediaUrl: product.image_url,
    mediaType: "image",
  }));
  const heroProductIds = configuration.hero.productIds.filter((id) => productOptions.some((option) => option.value === id));
  const saveHero = saveStorefrontPageHeroAction.bind(null, target.editorSlug);
  const saveDetail = saveStorefrontPageDetailAction.bind(null, target.editorSlug);
  const saveSeo = saveStorefrontPageSeoAction.bind(null, target.editorSlug);

  const effectiveSeo = target.syncedSeo
    ? {
        ...configuration.seo,
        title: target.syncedSeo.title,
        description: target.syncedSeo.description,
      }
    : configuration.seo;

  const defaultSeoTitle =
    target.kind === "bundles"
      ? defaultBundlesSeo.title
      : target.kind === "collection"
        ? `${target.entityName ?? target.name} | N7 Cosmetics`
        : target.kind === "category"
          ? `${target.entityName ?? target.name} | ${target.collectionName ?? "Collection"} | N7 Cosmetics`
          : `${target.name} | N7 Cosmetics`;

  const defaultSeoDescription =
    target.kind === "bundles"
      ? defaultBundlesSeo.description
      : target.kind === "collection"
        ? target.entityDescription?.slice(0, 320) ||
          configuration.hero.intro.slice(0, 320) ||
          `Explore ${target.entityName ?? target.name} at N7 Cosmetics.`
        : target.kind === "category"
          ? target.entityDescription?.slice(0, 320) ||
            configuration.hero.intro.slice(0, 320) ||
            `Explore ${target.entityName ?? target.name} fragrances in the ${target.collectionName ?? "N7"} collection at N7 Cosmetics.`
          : configuration.hero.intro.slice(0, 320) ||
            "Explore a limited-time fragrance offer from N7 Cosmetics, available only while stock lasts.";

  const seoSyncNote =
    target.kind === "collection"
      ? "Meta title and description stay synced with this collection’s catalog SEO settings. Leave any field empty to use the page default."
      : target.kind === "category"
        ? "Meta title and description stay synced with this category’s catalog SEO settings. Leave any field empty to use the page default."
        : undefined;

  return (
    <div className="max-w-6xl">
      <PageHeader
        actions={(
          <>
            <Link className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50" href="/admin/pages"><ArrowLeft aria-hidden="true" size={14} /> Pages</Link>
            {target.live ? <Link className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 px-3 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800" href={target.path} target="_blank">View page <ArrowUpRight aria-hidden="true" size={14} /></Link> : null}
          </>
        )}
        description="Edit page-specific copy and product curation. The established storefront layout, colors, animations, and catalog behavior remain unchanged."
        eyebrow="Storefront page"
        title={target.name}
      />

      {query.saved ? (
        <Notice type="success">
          {query.saved === "hero" ? "Hero section" : query.saved === "seo" ? "SEO & meta tags" : "Detail section"} saved.
        </Notice>
      ) : null}
      {query.error ? <Notice>Check the fields and product selections in the {query.error} section.</Notice> : null}

      <div className="mt-6 space-y-4">
        <StorefrontPageSection action={saveHero} description="Page-specific headline, supporting copy, highlights, and up to three featured products." icon={<Images aria-hidden="true" size={18} />} id="hero" title="Hero section">
          <label className={label}>Eyebrow<input className={input} defaultValue={configuration.hero.eyebrow} maxLength={160} name="eyebrow" required /></label>
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
            <label className={label}>Title<input className={input} defaultValue={configuration.hero.title.lead} maxLength={160} name="titleLead" required /></label>
            <label className={label}>Accent title<input className={input} defaultValue={configuration.hero.title.accent} maxLength={160} name="titleAccent" required={target.kind !== "collection"} /></label>
          </div>
          <label className={`${label} sm:col-span-2`}>Introductory copy<textarea className={input} defaultValue={configuration.hero.intro} maxLength={1600} name="intro" required={target.kind !== "collection"} rows={3} /></label>
          <label className={`${label} sm:col-span-2`}>Statement<textarea className={input} defaultValue={configuration.hero.statement} maxLength={500} name="statement" required={target.kind !== "collection"} rows={2} /></label>
          <fieldset className="grid gap-3 rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 sm:col-span-2 sm:grid-cols-3">
            <legend className="px-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-600">Hero highlights</legend>
            {configuration.hero.highlights.slice(0, 3).map((highlight, index) => <label className={label} key={index}>Highlight {index + 1}<input className={input} defaultValue={highlight} maxLength={160} name="highlights" required={target.kind !== "collection"} /></label>)}
          </fieldset>
          <div className="sm:col-span-2">
            <CustomSelect defaultValue={heroProductIds} label="Hero products" maximumSelected={3} multiple name="productIds" options={productOptions} placeholder="Use collection products automatically" />
            <p className="mt-1.5 text-[11px] leading-5 text-zinc-500">Choose up to three database products in display order. Leave empty to select automatically from this page&apos;s database collection.</p>
          </div>
        </StorefrontPageSection>

        <StorefrontPageSection action={saveDetail} description="The page-specific header and optional coming-soon state for the database-driven product index." icon={<LayoutTemplate aria-hidden="true" size={18} />} id="detail" title="Detail section">
          <label className={label}>Eyebrow<input className={input} defaultValue={configuration.detail.eyebrow} maxLength={160} name="eyebrow" required /></label>
          <label className={label}>Section title<input className={input} defaultValue={configuration.detail.title} maxLength={190} name="title" required /></label>
          <label className={`${label} sm:col-span-2`}>Header statement<textarea className={input} defaultValue={configuration.detail.description} maxLength={1000} name="description" required={target.kind !== "collection"} rows={3} /></label>
          <label className={`${label} sm:col-span-2`}>Credit line<input className={input} defaultValue={configuration.detail.credit} maxLength={190} name="credit" required /></label>
          {target.kind !== "sale" ? <StorefrontComingSoonEditor content={configuration.detail.comingSoon} /> : null}
        </StorefrontPageSection>

        <StorefrontPageSection action={saveSeo} description="Control search engine title, meta description, keywords, and canonical URL. Leave fields empty to use page defaults." icon={<Search aria-hidden="true" size={18} />} id="seo" title="SEO & meta tags">
          <StorefrontPageSeoFields
            defaultDescription={defaultSeoDescription}
            defaultPath={target.path}
            defaultTitle={defaultSeoTitle}
            seo={effectiveSeo}
            syncNote={seoSyncNote}
          />
        </StorefrontPageSection>
      </div>
    </div>
  );
}
