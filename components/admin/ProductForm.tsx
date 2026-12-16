"use client";

import { useMemo, useState } from "react";
import { Boxes, FileText, Images, PackageCheck, Sparkles } from "lucide-react";
import AdminToggle from "@/components/admin/AdminToggle";
import type { CatalogAction } from "@/lib/admin/catalog-form";
import { validateProductForm } from "@/lib/admin/product-form";
import CatalogForm from "./CatalogForm";
import { CatalogInput, CatalogSelect, CatalogTextarea } from "./CatalogFields";
import MediaDropzone from "@/components/admin/MediaDropzone";
import type { CatalogOption, ProductFormRecord } from "@/lib/admin/products";
import { cn } from "@/lib/cn";
import { editableProductStatuses, requiresLaunchStock, type EditableProductStatus } from "@/lib/commerce/product-status";
import CatalogFormActions from "./CatalogFormActions";
import CatalogSeoFields from "./CatalogSeoFields";
import SectionHeader from "./CatalogSectionHeader";
import ScentProfileFields from "./ScentProfileFields";
import { penceToPounds, slugify } from "@/lib/admin/form";

interface ProductFormProps {
  product?: ProductFormRecord | null;
  categories: CatalogOption[];
  collections: CatalogOption[];
  action: CatalogAction;
  returnTo: string;
}

type NoteGroup = "top" | "heart" | "base";

const labelClass = "block text-sm font-medium text-zinc-700";

function structuredNotes(product: ProductFormRecord | null | undefined): Record<NoteGroup, string> {
  const empty = { top: "", heart: "", base: "" };
  if (!product?.fragrance_notes_json) return empty;
  let source: unknown = product.fragrance_notes_json;
  if (typeof source === "string") {
    const rawSource = source;
    try { source = JSON.parse(rawSource); } catch { return { ...empty, top: rawSource }; }
  }
  if (Array.isArray(source)) {
    const groups: Record<NoteGroup, string[]> = { top: [], heart: [], base: [] };
    for (const entry of source) {
      if (typeof entry !== "string") continue;
      const match = entry.match(/^(top|heart|middle|base)(?:\s+notes?)?\s*:\s*(.+)$/i);
      const group: NoteGroup = match?.[1]?.toLowerCase() === "base" ? "base" : ["heart", "middle"].includes(match?.[1]?.toLowerCase() ?? "") ? "heart" : "top";
      groups[group].push(match?.[2] ?? entry);
    }
    return { top: groups.top.join(", "), heart: groups.heart.join(", "), base: groups.base.join(", ") };
  }
  if (typeof source === "object" && source) {
    const record = source as Record<string, unknown>;
    const read = (key: NoteGroup) => Array.isArray(record[key]) ? record[key].filter((note): note is string => typeof note === "string").join(", ") : typeof record[key] === "string" ? record[key] : "";
    return { top: read("top"), heart: read("heart"), base: read("base") };
  }
  return empty;
}

export default function ProductForm({ product, categories, collections, action, returnTo }: ProductFormProps) {
  const [status, setStatus] = useState<EditableProductStatus>(
    product?.status === "ACTIVE" || product?.status === "COMING_SOON" ? product.status : "DRAFT",
  );
  const launching = requiresLaunchStock(product?.status, status);
  const [stock, setStock] = useState(String(product?.stock_on_hand ?? 0));
  const [launchStock, setLaunchStock] = useState("");
  const [name, setName] = useState(product?.name ?? "");
  const [shortDescription, setShortDescription] = useState(product?.short_description ?? "");
  const [inspiredBy, setInspiredBy] = useState(product?.inspired_by ?? "");
  const [productCode, setProductCode] = useState(product?.product_code ?? "");
  const [showConcentration, setShowConcentration] = useState(Boolean(product?.show_concentration));
  const [concentrationPercentage, setConcentrationPercentage] = useState(
    product?.concentration_percentage == null ? "" : String(Number(product.concentration_percentage)),
  );
  const selectedCategories = product?.category_ids?.split(",").filter(Boolean) ?? [];
  const selectedCollections = product?.collection_ids?.split(",").filter(Boolean) ?? [];
  const [selectedCollectionIds, setSelectedCollectionIds] = useState(selectedCollections);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState(selectedCategories);
  const availableCategories = categories.filter((category) => category.collection_id && selectedCollectionIds.includes(category.collection_id));
  function changeCollections(ids: string[]) {
    setSelectedCollectionIds(ids);
    const allowedCategories = new Set(categories.filter((category) => category.collection_id && ids.includes(category.collection_id)).map((category) => category.id));
    setSelectedCategoryIds((current) => current.filter((id) => allowedCategories.has(id)));
  }
  const recreationCollectionIds = useMemo(() => new Set(collections.filter((collection) => collection.storefront_template === "recreations").map((collection) => collection.id)), [collections]);
  const isRecreationsProduct = selectedCollectionIds.some((collectionId) => recreationCollectionIds.has(collectionId));
  const notes = useMemo(() => structuredNotes(product), [product]);
  const slugPreview = slugify(name) || "product-name";
  const primaryImage = product?.images?.[0];
  const galleryImages = product?.images?.slice(1) ?? [];

  const stockField = (
    <label className={cn(labelClass, launching && "min-w-0 flex-1 sm:max-w-40")}>
      Stock on hand<span className="ml-1 text-red-600">*</span>
      <CatalogInput
        name="stockOnHand"
        type="number"
        required
        min={launching ? 1 : 0}
        max={1000000}
        placeholder={launching ? "At least 1" : undefined}
        value={launching ? launchStock : stock}
        onChange={(event) => (launching ? setLaunchStock : setStock)(event.target.value)}
      />
    </label>
  );

  return (
    <CatalogForm action={action} validate={data => validateProductForm(data, recreationCollectionIds, product?.status)}
      className={launching ? "pb-56 sm:pb-52 lg:pb-36" : undefined}>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader description="The essential information customers use to identify and browse this product." icon={Boxes} title="Product information" />
            <div className="grid gap-5 lg:grid-cols-2">
              <label className={cn(labelClass, "lg:col-span-2")}>Product name<span className="ml-1 text-red-600">*</span><CatalogInput autoComplete="off" maxLength={190} name="name" onChange={(event) => setName(event.target.value)} placeholder="e.g. Infinity Oud Eau de Parfum" required value={name} /><span className="mt-2 block text-xs font-normal wrap-anywhere text-zinc-600">Storefront URL /products/{slugPreview}</span></label>
              <input name="productType" type="hidden" value="STANDARD" />
              <CatalogSelect defaultValue={product?.audience ?? "UNSPECIFIED"} label="Audience" name="audience" options={[{ value: "UNSPECIFIED", label: "Unspecified" }, { value: "MEN", label: "Men" }, { value: "WOMEN", label: "Women" }, { value: "UNISEX", label: "Unisex" }]} required searchable={false} />
              <label className={labelClass}>Brand<CatalogInput defaultValue={product?.brand ?? "N7 Cosmetics"} maxLength={150} name="brand" placeholder="N7 Cosmetics" /></label>
              <CatalogSelect className="lg:col-span-2" value={selectedCollectionIds} emptyMessage="Create collections first." label="Collections" multiple name="collectionIds" onChange={changeCollections} options={collections.map((collection) => ({ value: collection.id, label: collection.name, mediaUrl: collection.image_url, mediaType: "image" }))} placeholder="Select one or more collections" />
              <CatalogSelect className="lg:col-span-2" value={selectedCategoryIds} onChange={setSelectedCategoryIds} emptyMessage={selectedCollectionIds.length ? "Create categories in the selected collections first." : "Select a collection first."} label="Categories" multiple name="categoryIds" options={availableCategories.map((category) => ({ value: category.id, label: category.name, description: category.collection_name, mediaUrl: category.image_url, mediaType: "image" }))} placeholder="Select categories from these collections" />
              {isRecreationsProduct ? (
                <div className="grid gap-5 lg:col-span-2 lg:grid-cols-2">
                  <label className={labelClass}>Inspired by<span className="ml-1 text-red-600">*</span><CatalogInput maxLength={190} name="inspiredBy" onChange={(event) => setInspiredBy(event.target.value)} placeholder="Original fragrance or scent inspiration" required value={inspiredBy} /></label>
                  <label className={labelClass}>Product code<span className="ml-1 text-red-600">*</span><CatalogInput maxLength={100} name="productCode" onChange={(event) => setProductCode(event.target.value)} placeholder="e.g. REC-001" required value={productCode} /></label>
                </div>
              ) : null}
              <AdminToggle defaultChecked={Boolean(product?.featured)} description="Show this item in eligible featured-product areas." label="Featured product" name="featured" />
              <AdminToggle
                defaultChecked={showConcentration}
                description="Display Extrait De Parfum on the product page."
                label="Show concentration"
                name="showConcentration"
                onChange={setShowConcentration}
              />
              {showConcentration && (
                <label className={cn(labelClass, "lg:col-start-2")}>
                  Concentration percentage (optional)
                  <span className="relative mt-2 block">
                    <CatalogInput
                      name="concentrationPercentage"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      step="0.01"
                      placeholder="e.g. 35"
                      value={concentrationPercentage}
                      onChange={(event) => setConcentrationPercentage(event.target.value)}
                      className="mt-0 pr-10"
                    />
                    <span aria-hidden="true" className="pointer-events-none absolute top-0 right-3 flex h-11 items-center text-zinc-600">%</span>
                  </span>
                </label>
              )}
            </div>
          </section>

          <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader description="Write clear storefront copy without mixing it with technical or SEO fields." icon={FileText} title="Product content" />
            <label className={labelClass}>Short description<CatalogTextarea maxLength={500} name="shortDescription" onChange={(event) => setShortDescription(event.target.value)} placeholder="A concise product summary for cards and the top of the product page." rows={3} value={shortDescription} /><span className="mt-1 block text-right text-[11px] font-normal text-zinc-600">{shortDescription.length}/500</span></label>
            <label className={labelClass}>Full description<CatalogTextarea defaultValue={product?.description ?? ""} maxLength={30000} name="description" placeholder="Describe the scent, character, performance, use, and any relevant product details." rows={8} /></label>
          </section>

          <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader description="Separate the fragrance pyramid so the product page can present it clearly." icon={Sparkles} title="Fragrance profile" />
            <div className="grid gap-5 lg:grid-cols-3">
              <label className={labelClass}>Top notes<CatalogTextarea defaultValue={notes.top} maxLength={500} name="topNotes" placeholder="Bergamot, lemon" rows={3} /></label>
              <label className={labelClass}>Heart notes<CatalogTextarea defaultValue={notes.heart} maxLength={500} name="heartNotes" placeholder="Rose, jasmine" rows={3} /></label>
              <label className={labelClass}>Base notes<CatalogTextarea defaultValue={notes.base} maxLength={500} name="baseNotes" placeholder="Oud, amber, musk" rows={3} /></label>
            </div>
            <p className="text-xs leading-5 text-zinc-600">Separate individual notes with commas. Empty fragrance groups are simply omitted.</p>
            <ScentProfileFields value={product?.scent_profile_json} />
          </section>

          <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader description="Maintain the product’s pricing, size, weight, and available stock. SKU and low-stock policy are managed automatically." icon={PackageCheck} title="Pricing and inventory" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <label className={labelClass}>Selling price (£)<span className="ml-1 text-red-600">*</span><CatalogInput defaultValue={penceToPounds(product?.price_pence)} inputMode="decimal" name="price" placeholder="29.99" required /></label>
              <label className={labelClass}>Compare-at price (£)<CatalogInput defaultValue={penceToPounds(product?.compare_at_price_pence)} inputMode="decimal" name="compareAtPrice" placeholder="39.99" /></label>
              <label className={labelClass}>Cost per item (£)<CatalogInput defaultValue={penceToPounds(product?.cost_pence)} inputMode="decimal" name="cost" placeholder="Optional" /></label>
              <label className={labelClass}>Size / option label<span className="ml-1 text-red-600">*</span><CatalogInput defaultValue={product?.variant_title ?? "100 ml"} maxLength={150} name="sizeLabel" placeholder="100 ml" required /></label>
              <label className={labelClass}>Weight (grams)<CatalogInput defaultValue={product?.weight_grams ?? ""} min={1} name="weightGrams" placeholder="Optional" type="number" /></label>
              {status === "COMING_SOON" ? (
                <p className="self-center text-sm text-amber-900">Visible on the storefront. Enter stock when you switch to Active to start selling.</p>
              ) : !launching && stockField}
            </div>
          </section>

          <CatalogSeoFields kind="product" title={product?.seo_title} description={product?.seo_description}
            name={name} summary={shortDescription} path={`/products/${slugPreview}`} />
        </div>

        <aside className="min-w-0 space-y-6 xl:sticky xl:top-23">
          <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <SectionHeader description="The main image used on cards, listings, and product pages." icon={Images} title="Primary image" />
            <MediaDropzone accept="image" defaultAssets={primaryImage ? [{ url: primaryImage.url, name: product?.name, type: "image" }] : []} hint="One image. Alt text is generated from the product name." label="Primary product image" maxFiles={1} name="primaryMedia" />
          </section>
          <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <SectionHeader description="Additional product images displayed in the saved order." icon={Images} title="Product gallery" />
            <MediaDropzone accept="image" defaultAssets={galleryImages.map((image, index) => ({ url: image.url, name: `${product?.name ?? "Product"} gallery ${index + 1}`, type: "image" }))} hint="Up to 12 images. Use the arrows to arrange their display order." label="Gallery images" maxFiles={12} multiple name="galleryMedia" />
          </section>
          <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <SectionHeader description="Optional product clips for the product page and reusable merchandising areas." icon={Images} title="Product videos" />
            <MediaDropzone accept="video" defaultAssets={(product?.videos ?? []).map((video, index) => ({ url: video.url, name: video.title ?? `${product?.name ?? "Product"} video ${index + 1}`, type: "video" }))} hint="Optional. Add up to 6 MP4, MOV, or WebM videos." label="Product videos" maxFiles={6} multiple name="videoMedia" />
          </section>
        </aside>
      </div>

      <CatalogFormActions statuses={editableProductStatuses} status={status} onChange={setStatus}
        label="Product status" returnTo={returnTo} submitLabel={product ? "Update product" : "Create product"}>
        {launching && stockField}
      </CatalogFormActions>
    </CatalogForm>
  );
}
