"use client";

import { useEffect, useState } from "react";
import { Images, Layers3 } from "lucide-react";
import { validationErrors, type CatalogAction } from "@/lib/admin/catalog-form";
import {
  categoryStatuses, collectionStatuses, groupSlugError, invalidPosition, isCollectionPosition, minCollectionPosition,
  maxCollectionPosition, parseCategory, parseCollection, positionTaken, type CategoryStatus, type CollectionStatus,
} from "@/lib/admin/collection-form";
import { formString, slugify } from "@/lib/admin/form";
import { cn } from "@/lib/cn";
import type { CategoryRecord } from "@/lib/commerce/categories";
import type { CollectionRecord, CollectionSummary } from "@/lib/commerce/collection-records";
import { CatalogInput, CatalogSelect, CatalogTextarea } from "./CatalogFields";
import CatalogForm from "./CatalogForm";
import CatalogFormActions from "./CatalogFormActions";
import CatalogSeoFields from "./CatalogSeoFields";
import SectionHeader from "./CatalogSectionHeader";
import MediaDropzone from "./MediaDropzone";

type Props = { action: CatalogAction } & (
  | { kind: "collection"; collection?: CollectionRecord }
  | { kind: "category"; category?: CategoryRecord; collections: CollectionSummary[] }
);

const label = "block text-sm font-medium text-zinc-700";
const hint = "mt-2 block text-xs font-normal leading-5 text-zinc-600";

function usePositionCheck(raw: string, id?: string, collectionId?: string) {
  const [result, setResult] = useState<{ key: string; status: "taken" | "available" | "offline" }>();
  const position = Number(raw);
  const valid = collectionId !== "" && raw !== "" && isCollectionPosition(position);
  const key = valid ? new URLSearchParams({ position: String(position), ...(id ? { id } : {}), ...(collectionId ? { collectionId } : {}) }).toString() : "";
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/admin/api/collections/sort-order?${key}`, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]) });
        if (!response.ok) throw new Error("Position check failed");
        const data: { available: boolean } = await response.json();
        if (!controller.signal.aborted) setResult({ key, status: data.available ? "available" : "taken" });
      } catch {
        if (!controller.signal.aborted) setResult({ key, status: "offline" });
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key]);
  if (collectionId === "") return "parent";
  if (!raw) return "auto";
  if (!valid) return "invalid";
  return result?.key === key ? result.status : "checking";
}

const messages = {
  parent: "Choose a parent collection to check the sort order.",
  auto: "Leave empty to place this item last. Lower numbers appear first.",
  checking: "Checking availability…",
  available: "This position is available.",
  offline: "Couldn’t check availability. The position will be checked when you save.",
};

export default function CatalogGroupForm(props: Props) {
  const { kind, action } = props;
  const item = props.kind === "category" ? props.category : props.collection;
  const title = kind === "category" ? "Category" : "Collection";
  const [parentId, setParentId] = useState(props.kind === "category" ? props.category?.collection_id ?? "" : "");
  const parent = props.kind === "category" ? props.collections.find(row => row.id === parentId) : undefined;
  const [status, setStatus] = useState<CategoryStatus | CollectionStatus>(item?.status ?? "ACTIVE");
  const [name, setName] = useState(item?.name ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [order, setOrder] = useState(String(item?.sort_order ?? ""));
  const check = usePositionCheck(order, item?.id, kind === "category" ? parent?.id ?? "" : undefined);
  const source = slug.trim() || name.trim();
  const segment = slugify(source);
  const prefix = kind === "category" ? `/${parent?.slug ?? "collection-name"}` : "";
  const path = `${prefix}/${segment || `${kind}-name`}`;
  const orderError = check === "taken" ? positionTaken : check === "invalid" ? invalidPosition : undefined;

  function validate(form: FormData) {
    const parsed = kind === "category" ? parseCategory(form) : parseCollection(form);
    const errors = parsed.success ? {} : validationErrors(parsed.error);
    if (!formString(form, "name") && !formString(form, "slug")) delete errors.slug;
    if (props.kind === "category" && !props.collections.some(row => row.id === formString(form, "collectionId"))) {
      errors.collectionId = ["Choose an available parent collection."];
    }
    if (orderError && formString(form, "sortOrder") === order && formString(form, "collectionId") === parentId) {
      errors.sortOrder = [orderError];
    }
    return errors;
  }

  return (
    <CatalogForm action={action} validate={validate}>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader description="Set the name and URL customers will see on the storefront." icon={Layers3} title={`${title} information`} />
            <div className="grid gap-5 lg:grid-cols-2">
              <label className={cn(label, kind === "collection" && "lg:col-span-2")}>{title} name <span className="text-red-700">*</span>
                <CatalogInput name="name" autoComplete="off" required minLength={2} maxLength={150} value={name} onChange={event => setName(event.target.value)} placeholder={kind === "category" ? "e.g. Floral fragrances" : "e.g. Summer fragrances"} />
              </label>
              {props.kind === "category" && (
                <div>
                  <CatalogSelect label="Parent collection *" name="collectionId" required value={parent?.id ?? ""}
                    onChange={values => setParentId(values[0] ?? "")} placeholder="Choose a collection" emptyMessage="No available collections."
                    options={props.collections.map(row => ({ value: row.id, label: row.name, mediaUrl: row.image_url, mediaType: "image" }))} />
                  <p className={hint}>{props.category?.collection_status === "ARCHIVED" && !parent
                    ? "The original collection is archived. Choose an available parent."
                    : "All products in this category must belong to the selected collection."}</p>
                </div>
              )}
              <label className={label}>Slug
                <CatalogInput name="slug" value={slug} onChange={event => setSlug(event.target.value)} maxLength={190} placeholder="Generated from the name" aria-describedby="catalog-url"
                  liveError={source ? groupSlugError(kind, segment) : undefined} />
                <span id="catalog-url" className={cn(hint, "wrap-anywhere")}>Storefront URL <bdi>{path}</bdi></span>
              </label>
              <label className={cn(label, "group")}>Sort order
                <CatalogInput name="sortOrder" type="number" step={1} min={minCollectionPosition} max={maxCollectionPosition}
                  value={order} placeholder="Automatic" onChange={event => setOrder(event.target.value)}
                  aria-describedby="catalog-position" liveError={orderError} />
                <span className={cn(hint, "group-has-aria-invalid:hidden", check === "available" && "text-emerald-800")} id="catalog-position" aria-live="polite">
                  {check !== "taken" && check !== "invalid" && messages[check]}
                </span>
              </label>
              <label className={cn(label, "lg:col-span-2")}>Description
                <CatalogTextarea name="description" value={description} onChange={event => setDescription(event.target.value)}
                  maxLength={kind === "category" ? 5000 : 10000} placeholder={`Describe this ${kind}`} rows={5} />
                <span className={hint}>Used as the page introduction until you customize the hero in Pages.</span>
              </label>
            </div>
          </section>
          <CatalogSeoFields kind={kind} title={item?.seo_title} description={item?.seo_description} name={name} summary={description} path={path} />
        </div>
        <aside className="min-w-0 xl:sticky xl:top-24">
          <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <SectionHeader description={`Shown on the ${kind} page when there are no featured products to display.`} icon={Images} title="Primary image" />
            <MediaDropzone accept="image" defaultAssets={item?.image_url ? [{ url: item.image_url, name: item.name, type: "image" }] : []}
              hint="One image up to 10 MB." label={`${title} image`} name="imageUrl" />
          </section>
        </aside>
      </div>
      <CatalogFormActions statuses={kind === "category" ? categoryStatuses : collectionStatuses} status={status}
        onChange={setStatus} label={`${title} status`} disabled={check === "checking"}
        returnTo={kind === "category" ? "/admin/categories" : "/admin/collections"}
        submitLabel={`${item ? "Update" : "Create"} ${kind}`} />
    </CatalogForm>
  );
}
