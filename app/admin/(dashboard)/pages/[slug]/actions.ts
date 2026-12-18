"use server";

import { visibleProductSql } from "@/lib/commerce/product-status";
import { formCheckbox, formString, formStringList } from "@/lib/admin/form";
import {
  cleanupUnreferencedMediaUrls,
  mergeMediaSubmission,
  MediaUploadError,
  removeStoredMediaFiles,
  storeMediaFiles,
  submittedMediaFiles,
  type StoredMediaAsset,
} from "@/lib/admin/media";
import {
  pageProductFilter,
  resolveStorefrontPageEditorTarget,
  type StorefrontPageEditorTarget,
} from "@/lib/admin/storefront-page-editor";
import type { StorefrontPageFormState } from "@/lib/admin/storefront-page-form";
import { writeAuditLog } from "@/lib/auth/audit";
import { getRequestMetadata } from "@/lib/auth/request";
import { requireAdministrator } from "@/lib/auth/session";
import { executeMutation, selectOne, selectRows } from "@/lib/db/query";
import { withTransaction } from "@/lib/db/transaction";
import { normalizeStorefrontPageDetail } from "@/lib/storefront-pages/config";
import { parseStorefrontPageSeo } from "@/lib/storefront-pages/seo";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum);
const optionalText = (maximum: number) => z.string().trim().max(maximum);
const productId = z.string().regex(/^[1-9]\d*$/);
const productIds = (maximum: number) =>
  z
    .array(productId)
    .max(maximum)
    .transform((values) => [...new Set(values)]);

const heroSchema = (supportingText: typeof requiredText) => z.object({
  eyebrow: requiredText(160),
  titleLead: requiredText(160),
  titleAccent: supportingText(160),
  intro: supportingText(1600),
  statement: supportingText(500),
  highlights: z.array(supportingText(160)).length(3),
  productIds: productIds(3),
});

const detailSchema = (supportingText: typeof requiredText) => z
  .object({
    eyebrow: requiredText(160),
    title: requiredText(190),
    description: supportingText(1000),
    credit: requiredText(190),
    showComingSoon: z.boolean(),
    comingSoonEyebrow: optionalText(160),
    comingSoonTitle: optionalText(190),
    comingSoonDescription: optionalText(1000),
  })
  .superRefine((value, context) => {
    if (!value.showComingSoon) return;
    if (!value.comingSoonEyebrow)
      context.addIssue({
        code: "custom",
        message: "Coming soon eyebrow is required",
        path: ["comingSoonEyebrow"],
      });
    if (!value.comingSoonTitle)
      context.addIssue({
        code: "custom",
        message: "Coming soon title is required",
        path: ["comingSoonTitle"],
      });
    if (!value.comingSoonDescription)
      context.addIssue({
        code: "custom",
        message: "Coming soon description is required",
        path: ["comingSoonDescription"],
      });
  });

interface VisibleProductRow extends RowDataPacket {
  id: string;
}
interface SectionContentRow extends RowDataPacket {
  content_json: unknown;
}

function invalid(previousState: StorefrontPageFormState, message: string): StorefrontPageFormState {
  return { revision: previousState.revision, status: "error", message };
}

async function validateVisibleProductIds(
  ids: string[],
  target: StorefrontPageEditorTarget,
): Promise<boolean> {
  if (!ids.length) return true;
  const filter = pageProductFilter(target);
  const placeholders = ids.map(() => "?").join(", ");
  const rows = await selectRows<VisibleProductRow>(
    `SELECT CAST(p.id AS CHAR) AS id FROM products p
     WHERE ${visibleProductSql} AND p.id IN (${placeholders})
       ${filter.condition}`,
    [...ids, ...filter.values],
  );
  const found = new Set(rows.map((row) => row.id));
  return ids.every((id) => found.has(id));
}

async function writeSection(
  target: StorefrontPageEditorTarget,
  section: "hero" | "detail" | "seo",
  displayName: string,
  content: unknown,
  connection?: PoolConnection,
): Promise<void> {
  const sortOrder = section === "hero" ? 10 : section === "detail" ? 20 : 30;
  await executeMutation(
    `INSERT INTO page_sections (page_key, section_key, section_type, display_name, content_json, is_enabled, sort_order)
     VALUES (?, ?, 'fixed', ?, ?, 1, ?)
     ON DUPLICATE KEY UPDATE section_type = 'fixed', display_name = VALUES(display_name), content_json = VALUES(content_json), is_enabled = 1, sort_order = VALUES(sort_order)`,
    [
      target.databaseKey,
      section,
      displayName,
      JSON.stringify(content),
      sortOrder,
    ],
    connection,
  );
}

async function finishSectionSave(
  target: StorefrontPageEditorTarget,
  section: "hero" | "detail" | "seo",
  displayName: string,
  administratorId: string,
): Promise<StorefrontPageFormState> {
  const metadata = await getRequestMetadata();
  await writeAuditLog({
    administratorId,
    action: "STOREFRONT_PAGE_UPDATE",
    entityType: "page_section",
    entityId: `${target.databaseKey}.${section}`,
    summary: `Updated ${target.name} ${displayName.toLowerCase()}`,
    ipAddress: metadata.ipAddress,
  });
  revalidatePath(target.path);
  revalidatePath("/admin/pages");
  revalidatePath(`/admin/pages/${target.editorSlug}`);
  return { status: "success", revision: crypto.randomUUID() };
}

async function saveSection(
  target: StorefrontPageEditorTarget,
  section: "hero" | "detail" | "seo",
  displayName: string,
  content: unknown,
  administratorId: string,
): Promise<StorefrontPageFormState> {
  await writeSection(target, section, displayName, content);
  return finishSectionSave(target, section, displayName, administratorId);
}

function parseContentJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

export async function saveStorefrontPageHeroAction(
  slugValue: string,
  previousState: StorefrontPageFormState,
  formData: FormData,
): Promise<StorefrontPageFormState> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  const target = await resolveStorefrontPageEditorTarget(slugValue);
  if (!target) redirect("/admin/pages");
  const parsed = heroSchema(target.kind === "collection" ? optionalText : requiredText).safeParse({
    eyebrow: formString(formData, "eyebrow"),
    titleLead: formString(formData, "titleLead"),
    titleAccent: formString(formData, "titleAccent"),
    intro: formString(formData, "intro"),
    statement: formString(formData, "statement"),
    highlights: formStringList(formData, "highlights"),
    productIds: formStringList(formData, "productIds"),
  });
  if (!parsed.success) {
    return invalid(previousState, "Check the hero text, three highlights, and featured product selections.");
  }
  if (!(await validateVisibleProductIds(parsed.data.productIds, target))) {
    return invalid(previousState, "Choose storefront products that belong to this page, then try again.");
  }
  return saveSection(
    target,
    "hero",
    "Hero section",
    {
      eyebrow: parsed.data.eyebrow,
      title: { lead: parsed.data.titleLead, accent: parsed.data.titleAccent },
      intro: parsed.data.intro,
      statement: parsed.data.statement,
      highlights: parsed.data.highlights,
      productIds: parsed.data.productIds,
    },
    administrator.id,
  );
}

export async function saveStorefrontPageDetailAction(
  slugValue: string,
  previousState: StorefrontPageFormState,
  formData: FormData,
): Promise<StorefrontPageFormState> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  const target = await resolveStorefrontPageEditorTarget(slugValue);
  if (!target) redirect("/admin/pages");
  const parsed = detailSchema(target.kind === "collection" ? optionalText : requiredText).safeParse({
    eyebrow: formString(formData, "eyebrow"),
    title: formString(formData, "title"),
    description: formString(formData, "description"),
    credit: formString(formData, "credit"),
    showComingSoon:
      target.kind !== "sale" && formCheckbox(formData, "showComingSoon"),
    comingSoonEyebrow: formString(formData, "comingSoonEyebrow"),
    comingSoonTitle: formString(formData, "comingSoonTitle"),
    comingSoonDescription: formString(formData, "comingSoonDescription"),
  });
  if (!parsed.success) {
    const comingSoonIssue = parsed.error.issues.find((issue) => issue.code === "custom");
    return invalid(previousState, comingSoonIssue?.message ?? "Check the detail text and field lengths, then try again.");
  }

  if (target.kind === "sale") {
    return saveSection(
      target,
      "detail",
      "Detail section",
      {
        eyebrow: parsed.data.eyebrow,
        title: parsed.data.title,
        description: parsed.data.description,
        credit: parsed.data.credit,
        comingSoon: {
          enabled: false,
          eyebrow: "",
          title: "",
          description: "",
          image: "",
        },
      },
      administrator.id,
    );
  }

  const written: StoredMediaAsset[] = [];
  let previousImage = "";
  try {
    await withTransaction(async (connection) => {
      const existing = await selectOne<SectionContentRow>(
        "SELECT content_json FROM page_sections WHERE page_key = ? AND section_key = 'detail' FOR UPDATE",
        [target.databaseKey],
        connection,
      );
      const previousDetail = normalizeStorefrontPageDetail(
        parseContentJson(existing?.content_json),
      );
      previousImage = previousDetail.comingSoon.image;
      const stored = await storeMediaFiles(
        submittedMediaFiles(formData, "comingSoonImage"),
        {
          uploadedBy: administrator.id,
          connection,
          expectedType: "image",
          folder: "storefront-pages/coming-soon",
          altTexts: [
            `${parsed.data.comingSoonTitle || target.name} coming soon visual`,
          ],
          maximumFiles: 1,
        },
      );
      written.push(...stored);
      const allowedExistingUrls = new Set(previousImage ? [previousImage] : []);
      const imageUrls = mergeMediaSubmission(
        formData,
        "comingSoonImage",
        stored,
        allowedExistingUrls,
      );
      if (imageUrls.length > 1)
        throw new Error("Choose no more than one coming soon image.");

      await writeSection(
        target,
        "detail",
        "Detail section",
        {
          eyebrow: parsed.data.eyebrow,
          title: parsed.data.title,
          description: parsed.data.description,
          credit: parsed.data.credit,
          comingSoon: {
            enabled: parsed.data.showComingSoon,
            eyebrow: parsed.data.comingSoonEyebrow,
            title: parsed.data.comingSoonTitle,
            description: parsed.data.comingSoonDescription,
            image: imageUrls[0] ?? "",
          },
        },
        connection,
      );
    });
  } catch (error) {
    await removeStoredMediaFiles(written);
    console.error(`Unable to save ${slugValue} detail section`, error);
    return invalid(previousState, error instanceof MediaUploadError
      ? error.message
      : "The detail section could not be saved. Your changes are still in the form; please try again.");
  }

  await cleanupUnreferencedMediaUrls(
    previousImage ? [previousImage] : [],
  ).catch((error) =>
    console.error(`Unable to clean replaced ${slugValue} detail media`, error),
  );
  return finishSectionSave(target, "detail", "Detail section", administrator.id);
}

export async function saveStorefrontPageSeoAction(
  slugValue: string,
  previousState: StorefrontPageFormState,
  formData: FormData,
): Promise<StorefrontPageFormState> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  const target = await resolveStorefrontPageEditorTarget(slugValue);
  if (!target) redirect("/admin/pages");

  const parsed = parseStorefrontPageSeo(formData);
  if (!parsed.success) {
    return invalid(
      previousState,
      parsed.error.issues[0]?.message ?? "Check the SEO fields and try again.",
    );
  }

  try {
    await withTransaction(async (connection) => {
      await writeSection(target, "seo", "SEO & meta tags", parsed.data, connection);
      if (target.collectionId) {
        await executeMutation(
          "UPDATE collections SET seo_title = ?, seo_description = ? WHERE id = ?",
          [parsed.data.title || null, parsed.data.description || null, target.collectionId],
          connection,
        );
      } else if (target.categoryId) {
        await executeMutation(
          "UPDATE categories SET seo_title = ?, seo_description = ? WHERE id = ?",
          [parsed.data.title || null, parsed.data.description || null, target.categoryId],
          connection,
        );
      }
    });
  } catch (error) {
    console.error(`Unable to save ${slugValue} SEO section`, error);
    return invalid(
      previousState,
      "The SEO section could not be saved. Your changes are still in the form; please try again.",
    );
  }

  if (target.collectionId) {
    revalidatePath("/admin/collections");
    revalidatePath(`/admin/collections/${target.collectionId}`);
  } else if (target.categoryId) {
    revalidatePath("/admin/categories");
    revalidatePath(`/admin/categories/${target.categoryId}`);
  }

  return finishSectionSave(target, "seo", "SEO & meta tags", administrator.id);
}
