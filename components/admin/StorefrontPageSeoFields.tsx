"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import {
  isValidCanonicalUrl,
  SEO_CANONICAL_URL_MAX,
  SEO_DESCRIPTION_MAX,
  SEO_KEYWORDS_MAX,
  SEO_TITLE_MAX,
  type StorefrontPageSeoContent,
} from "@/lib/storefront-pages/seo";

interface StorefrontPageSeoFieldsProps {
  seo: StorefrontPageSeoContent;
  defaultTitle: string;
  defaultDescription: string;
  defaultPath: string;
  syncNote?: string;
}

const inputClass =
  "mt-1 min-h-11 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm leading-5 text-zinc-950 outline-none transition focus:border-amber-700 focus:ring-2 focus:ring-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 motion-reduce:transition-none";
const labelClass = "block text-[13px] font-medium leading-5 text-zinc-700";

function previewUrl(canonicalUrl: string, defaultPath: string): string {
  const trimmed = canonicalUrl.trim();
  if (!trimmed || !isValidCanonicalUrl(trimmed)) {
    return `n7cosmetics.co.uk${defaultPath}`;
  }
  if (trimmed.startsWith("/")) {
    return `n7cosmetics.co.uk${trimmed}`;
  }
  return trimmed.replace(/^https?:\/\//i, "");
}

export default function StorefrontPageSeoFields({
  seo,
  defaultTitle,
  defaultDescription,
  defaultPath,
  syncNote,
}: StorefrontPageSeoFieldsProps) {
  const [title, setTitle] = useState(seo.title);
  const [description, setDescription] = useState(seo.description);
  const [keywords, setKeywords] = useState(seo.keywords);
  const [canonicalUrl, setCanonicalUrl] = useState(seo.canonicalUrl);

  const canonicalInvalid =
    canonicalUrl.trim().length > 0 && !isValidCanonicalUrl(canonicalUrl);

  return (
    <>
      {syncNote ? (
        <p className="rounded-lg border border-amber-200/80 bg-amber-50/50 px-3 py-2 text-xs leading-5 text-amber-900 sm:col-span-2">
          {syncNote}
        </p>
      ) : null}

      <label className={labelClass}>
        Meta title
        <input
          className={inputClass}
          maxLength={SEO_TITLE_MAX}
          name="seoTitle"
          onChange={(event) => setTitle(event.target.value)}
          placeholder={defaultTitle}
          type="text"
          value={title}
        />
        <span className="mt-1 flex items-center justify-between gap-2 text-[11px] font-normal leading-4 text-zinc-500">
          <span>Leave empty to use the page default.</span>
          <span>
            {title.length}/{SEO_TITLE_MAX}
          </span>
        </span>
      </label>

      <label className={labelClass}>
        Canonical URL
        <input
          aria-invalid={canonicalInvalid}
          className={cn(
            inputClass,
            canonicalInvalid && "border-red-500 focus:border-red-600 focus:ring-red-100",
          )}
          maxLength={SEO_CANONICAL_URL_MAX}
          name="seoCanonicalUrl"
          onChange={(event) => setCanonicalUrl(event.target.value)}
          placeholder={`https://n7cosmetics.co.uk${defaultPath}`}
          type="text"
          value={canonicalUrl}
        />
        <span
          className={cn(
            "mt-1 block text-[11px] font-normal leading-4",
            canonicalInvalid ? "text-red-700" : "text-zinc-500",
          )}
        >
          {canonicalInvalid
            ? "Enter a site path starting with / or a full https:// URL."
            : "Optional. Leave empty to use this page’s URL, or enter a /path or full https:// URL."}
        </span>
      </label>

      <label className={cn(labelClass, "sm:col-span-2")}>
        Meta description
        <textarea
          className={inputClass}
          maxLength={SEO_DESCRIPTION_MAX}
          name="seoDescription"
          onChange={(event) => setDescription(event.target.value)}
          placeholder={defaultDescription}
          rows={3}
          value={description}
        />
        <span className="mt-1 flex items-center justify-between gap-2 text-[11px] font-normal leading-4 text-zinc-500">
          <span>Leave empty to use the page default.</span>
          <span>
            {description.length}/{SEO_DESCRIPTION_MAX}
          </span>
        </span>
      </label>

      <label className={cn(labelClass, "sm:col-span-2")}>
        Meta keywords
        <input
          className={inputClass}
          maxLength={SEO_KEYWORDS_MAX}
          name="seoKeywords"
          onChange={(event) => setKeywords(event.target.value)}
          placeholder="e.g. yusuf bhai perfumes, luxury fragrances uk, oud perfume"
          type="text"
          value={keywords}
        />
        <span className="mt-1 flex items-center justify-between gap-2 text-[11px] font-normal leading-4 text-zinc-500">
          <span>Optional comma-separated keywords. Leave empty to omit the keywords tag.</span>
          <span>
            {keywords.length}/{SEO_KEYWORDS_MAX}
          </span>
        </span>
      </label>

      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 wrap-anywhere sm:col-span-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
          Search result preview
        </p>
        <p className="mt-2 text-sm font-medium text-blue-700">
          {title.trim() || defaultTitle}
        </p>
        <p className="mt-1 text-xs text-emerald-800">
          {previewUrl(canonicalUrl, defaultPath)}
        </p>
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-600">
          {description.trim() || defaultDescription}
        </p>
      </div>
    </>
  );
}
