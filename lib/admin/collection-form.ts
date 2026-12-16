import { z } from "zod";
import { isCategoryCollectionSlug } from "../commerce/category-config";
import { formString, isDatabaseId, nullableFormString, slugify } from "./form";

export const collectionStatuses = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;
export type CollectionStatus = (typeof collectionStatuses)[number];

export const categoryStatuses = ["ACTIVE", "HIDDEN"] as const;
export type CategoryStatus = (typeof categoryStatuses)[number];

export interface CollectionPosition {
  id: string;
  sort_order: number;
}

export const minCollectionPosition = -100000;
export const maxCollectionPosition = 2147483647;

export function isCollectionPosition(value: number) {
  return Number.isInteger(value) && value >= minCollectionPosition && value <= maxCollectionPosition;
}

export function resolveCollectionPosition(rows: readonly CollectionPosition[], requested: number | null, id?: string) {
  if (requested !== null) {
    return isCollectionPosition(requested) && !rows.some((row) => row.id !== id && row.sort_order === requested)
      ? requested : null;
  }
  const maximum = rows.reduce((highest, row) => Math.max(highest, row.sort_order), 0);
  if (maximum < maxCollectionPosition) return maximum + 1;
  const taken = new Set(rows.map((row) => row.sort_order));
  let next = 1;
  while (taken.has(next)) next++;
  return next <= maxCollectionPosition ? next : null;
}

export const positionTaken = "This number is taken. Choose another number or leave it empty.";
export const invalidPosition = "Enter a whole number between -100000 and 2147483647.";
const invalidSlug = "Choose a valid URL that isn’t reserved by another page.";

const collectionSchema = z.object({
  name: z.string().min(2, "Enter at least 2 characters for the name.").max(150),
  slug: z.string().refine(isCategoryCollectionSlug, invalidSlug),
  description: z.string().max(10000).nullable(),
  status: z.enum(collectionStatuses, { error: "Select a collection status." }),
  sortOrder: z.number({ error: invalidPosition }).refine(isCollectionPosition, invalidPosition).nullable(),
  seoTitle: z.string().max(190).nullable(),
  seoDescription: z.string().max(320).nullable(),
});

export const categorySchema = collectionSchema.extend({
  slug: z.string().max(190).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Enter a valid category slug."),
  description: z.string().max(5000).nullable(),
  status: z.enum(categoryStatuses, { error: "Select a category status." }),
  collectionId: z.string().refine(isDatabaseId, "Choose a parent collection."),
});

export function groupSlugError(kind: "category" | "collection", slug: string) {
  const schema = kind === "category" ? categorySchema : collectionSchema;
  return schema.shape.slug.safeParse(slug).error?.issues[0]?.message;
}

function groupFields(form: FormData) {
  const name = formString(form, "name");
  const position = formString(form, "sortOrder");
  return {
    name,
    slug: slugify(formString(form, "slug") || name),
    description: nullableFormString(form, "description"),
    status: formString(form, "status"),
    sortOrder: position ? Number(position) : null,
    seoTitle: nullableFormString(form, "seoTitle"),
    seoDescription: nullableFormString(form, "seoDescription"),
  };
}

export function parseCollection(form: FormData) {
  return collectionSchema.safeParse(groupFields(form));
}

export function parseCategory(form: FormData) {
  return categorySchema.safeParse({ ...groupFields(form), collectionId: formString(form, "collectionId") });
}
