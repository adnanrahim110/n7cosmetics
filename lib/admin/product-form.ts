import { z } from "zod";
import { editableProductStatuses, requiresLaunchStock, type ProductStatus } from "../commerce/product-status";
import { scentProfileSchema, scentProfileFormInput } from "../commerce/scent-profile";
import { formCheckbox, formString, formStringList, nullableFormString, poundsToPence } from "./form";
import { validationErrors, type FieldErrors } from "./catalog-form";

const noteListSchema = z.array(z.string().min(1).max(100, "Use up to 100 characters per note.")).max(20, "Enter up to 20 notes.");
const money = z.number({ error: "Enter a non-negative price with up to two decimal places." })
  .int().nonnegative().max(4294967295, "Enter an amount up to £42,949,672.95.");
const stockError = "Enter a whole number from 0 to 1,000,000.";
const weightError = "Enter a positive whole number of grams.";
const productInputSchema = z.object({
  name: z.string().min(2, "Enter a product name with at least 2 characters.").max(190),
  productType: z.literal("STANDARD"),
  status: z.enum(editableProductStatuses, { error: "Select a product status." }),
  shortDescription: z.string().max(500).nullable(),
  description: z.string().max(30000).nullable(),
  brand: z.string().max(150).nullable(),
  inspiredBy: z.string().max(190).nullable(),
  productCode: z.string().max(100).nullable(),
  showConcentration: z.boolean(),
  concentrationPercentage: z.string()
    .regex(/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/, "Enter a percentage with up to two decimal places.")
    .transform(Number)
    .pipe(z.number().max(100, "Enter a percentage between 0 and 100."))
    .nullable(),
  audience: z.enum(["MEN", "WOMEN", "UNISEX", "UNSPECIFIED"], { error: "Choose an audience." }),
  fragranceNotes: z.object({ top: noteListSchema, heart: noteListSchema, base: noteListSchema }),
  scentProfile: scentProfileSchema,
  featured: z.boolean(),
  seoTitle: z.string().max(70).nullable(),
  seoDescription: z.string().max(160).nullable(),
  sizeLabel: z.string().min(1, "Enter a size or option label.").max(150),
  pricePence: money,
  compareAtPricePence: money.nullable(),
  costPence: money.nullable(),
  stockOnHand: z.number({ error: stockError }).int(stockError).min(0, stockError).max(1000000, stockError),
  weightGrams: z.number({ error: weightError }).int(weightError).positive(weightError).max(4294967295).nullable(),
  categoryIds: z.array(z.string().regex(/^[1-9]\d*$/)).max(100),
  collectionIds: z.array(z.string().regex(/^[1-9]\d*$/)).max(100),
}).superRefine((product, context) => {
  if (product.compareAtPricePence !== null && product.compareAtPricePence <= product.pricePence) {
    context.addIssue({ code: "custom", path: ["compareAtPricePence"], message: "Compare-at price must be higher than the selling price." });
  }
});

export const recreationFieldsSchema = z.object({
  inspiredBy: z.string().min(1, "Inspired by is required.").max(190),
  productCode: z.string().min(1, "Product code is required.").max(100),
});

export type ParsedProduct = z.infer<typeof productInputSchema>;
export const launchStockMessage = "Enter at least 1 unit of stock to make this product active.";
export const primaryImageMessage = "Add a primary image for a visible product.";

function parseOptionalMoney(value: string): number | null | undefined {
  if (!value) return null;
  return poundsToPence(value) ?? undefined;
}

function parseNoteList(value: string): string[] {
  return value.split(/[,\n]/).map((note) => note.trim()).filter(Boolean);
}

export function parseProductForm(formData: FormData) {
  const pricePence = poundsToPence(formString(formData, "price"));
  const status = formString(formData, "status");
  const stock = formString(formData, "stockOnHand");
  const showConcentration = formCheckbox(formData, "showConcentration");
  const weight = formString(formData, "weightGrams");
  return productInputSchema.safeParse({
    name: formString(formData, "name"),
    productType: formString(formData, "productType"),
    status,
    shortDescription: nullableFormString(formData, "shortDescription"),
    description: nullableFormString(formData, "description"),
    brand: nullableFormString(formData, "brand"),
    inspiredBy: nullableFormString(formData, "inspiredBy"),
    productCode: nullableFormString(formData, "productCode"),
    showConcentration,
    concentrationPercentage: showConcentration ? nullableFormString(formData, "concentrationPercentage") : null,
    audience: formString(formData, "audience"),
    fragranceNotes: {
      top: parseNoteList(formString(formData, "topNotes")),
      heart: parseNoteList(formString(formData, "heartNotes")),
      base: parseNoteList(formString(formData, "baseNotes")),
    },
    featured: formCheckbox(formData, "featured"),
    scentProfile: scentProfileFormInput(formData),
    seoTitle: nullableFormString(formData, "seoTitle"),
    seoDescription: nullableFormString(formData, "seoDescription"),
    sizeLabel: formString(formData, "sizeLabel"),
    pricePence,
    compareAtPricePence: parseOptionalMoney(formString(formData, "compareAtPrice")),
    costPence: parseOptionalMoney(formString(formData, "cost")),
    stockOnHand: status === "COMING_SOON" ? 0 : stock ? Number(stock) : undefined,
    weightGrams: weight ? Number(weight) : null,
    categoryIds: formStringList(formData, "categoryIds"),
    collectionIds: formStringList(formData, "collectionIds"),
  });
}

export function productMediaLimit(form: FormData) {
  let bytes = 0;
  for (const name of ["primaryMedia", "galleryMedia", "videoMedia"]) {
    for (const file of form.getAll(`${name}Files`)) {
      if (typeof file !== "string") bytes += file.size;
    }
    if (bytes > 300 * 1024 * 1024) return { [name]: ["Choose up to 300 MB of media per save."] };
  }
}

export function validateProductForm(form: FormData, recreationIds: ReadonlySet<string>, previous?: ProductStatus): FieldErrors {
  const parsed = parseProductForm(form);
  const errors = parsed.success ? {} : validationErrors(parsed.error);
  if (formStringList(form, "collectionIds").some(id => recreationIds.has(id))) {
    const details = recreationFieldsSchema.safeParse({
      inspiredBy: formString(form, "inspiredBy"), productCode: formString(form, "productCode"),
    });
    if (!details.success) Object.assign(errors, validationErrors(details.error));
  }
  const status = formString(form, "status");
  if (status === "ACTIVE" && requiresLaunchStock(previous, status) && Number(formString(form, "stockOnHand")) < 1) {
    errors.stockOnHand = [launchStockMessage];
  }
  const hasUpload = form.getAll("primaryMediaFiles").some(file => typeof file !== "string" && file.size > 0);
  if (status !== "DRAFT" && !formString(form, "primaryMedia") && !hasUpload) errors.primaryMedia = [primaryImageMessage];
  return { ...errors, ...productMediaLimit(form) };
}
