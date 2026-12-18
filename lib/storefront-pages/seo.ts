import { z } from "zod";

export interface StorefrontPageSeoContent {
  title: string;
  description: string;
  keywords: string;
  canonicalUrl: string;
}

export const SEO_TITLE_MAX = 190;
export const SEO_DESCRIPTION_MAX = 320;
export const SEO_KEYWORDS_MAX = 500;
export const SEO_CANONICAL_URL_MAX = 500;

export const defaultHomepageSeo = {
  title: "Yusuf Bhai Perfumes UK | N7 Cosmetics Official Distributor",
  description:
    "Shop Yusuf Bhai perfumes in the UK from N7 Cosmetics, an official distributor. Explore Yusuf Bhai Originals and expertly recreated fragrance profiles.",
} as const;

export const defaultBundlesSeo = {
  title: "Fragrance Bundles | N7 Cosmetics",
  description:
    "Shop six curated N7 Cosmetics fragrance trios, bringing together signature Yusuf Bhai originals and recreation favourites.",
} as const;

export function emptyStorefrontPageSeo(): StorefrontPageSeoContent {
  return {
    title: "",
    description: "",
    keywords: "",
    canonicalUrl: "",
  };
}

export function isValidCanonicalUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/\s/.test(trimmed)) return false;
  if (/^\/(?!\/)[^\s]*$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseSeoKeywords(value: string | string[] | undefined): string[] {
  if (!value) return [];
  const rawItems = Array.isArray(value) ? value : value.split(",");
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of rawItems) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function text(value: unknown, maximum: number): string {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

export function normalizeStorefrontPageSeo(value: unknown): StorefrontPageSeoContent {
  const candidate =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const rawCanonical = text(candidate.canonicalUrl, SEO_CANONICAL_URL_MAX);
  return {
    title: text(candidate.title, SEO_TITLE_MAX),
    description: text(candidate.description, SEO_DESCRIPTION_MAX),
    keywords: text(candidate.keywords, SEO_KEYWORDS_MAX),
    canonicalUrl: isValidCanonicalUrl(rawCanonical) ? rawCanonical : "",
  };
}

export const storefrontPageSeoSchema = z.object({
  title: z.string().trim().max(SEO_TITLE_MAX, `Meta title must be ${SEO_TITLE_MAX} characters or fewer.`),
  description: z
    .string()
    .trim()
    .max(SEO_DESCRIPTION_MAX, `Meta description must be ${SEO_DESCRIPTION_MAX} characters or fewer.`),
  keywords: z
    .string()
    .trim()
    .max(SEO_KEYWORDS_MAX, `Meta keywords must be ${SEO_KEYWORDS_MAX} characters or fewer.`),
  canonicalUrl: z
    .string()
    .trim()
    .max(SEO_CANONICAL_URL_MAX, `Canonical URL must be ${SEO_CANONICAL_URL_MAX} characters or fewer.`)
    .refine(
      isValidCanonicalUrl,
      "Canonical URL must be a site path starting with / or a full https:// URL.",
    ),
});

function readFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function parseStorefrontPageSeo(formData: FormData) {
  return storefrontPageSeoSchema.safeParse({
    title: readFormValue(formData, "seoTitle"),
    description: readFormValue(formData, "seoDescription"),
    keywords: readFormValue(formData, "seoKeywords"),
    canonicalUrl: readFormValue(formData, "seoCanonicalUrl"),
  });
}
