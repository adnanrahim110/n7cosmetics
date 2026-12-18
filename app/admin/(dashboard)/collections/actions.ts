"use server";

import { renameLinks } from "@/lib/admin/catalog-links";
import type { RowDataPacket } from "mysql2/promise";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDatabaseId } from "@/lib/admin/form";
import { fieldError, validationErrors, type CatalogFormState } from "@/lib/admin/catalog-form";
import { parseCollection, positionTaken, resolveCollectionPosition, type CollectionPosition } from "@/lib/admin/collection-form";
import {
  cleanupUnreferencedMediaUrls, MediaUploadError, mergeMediaSubmission, removeStoredMediaFiles,
  storeMediaFiles, submittedMediaFiles, type StoredMediaAsset,
} from "@/lib/admin/media";
import { writeAuditLog } from "@/lib/auth/audit";
import { getRequestMetadata } from "@/lib/auth/request";
import { requireAdministrator } from "@/lib/auth/session";
import { isCategoryCollectionSlug } from "@/lib/commerce/category-config";
import { syncPageSectionSeoTitleDescription } from "@/lib/admin/storefront-page-seo";
import { storefrontCollectionDatabaseKey } from "@/lib/storefront-pages/config";
import { executeMutation, selectRows } from "@/lib/db/query";
import { withTransaction } from "@/lib/db/transaction";

interface PositionRow extends RowDataPacket, CollectionPosition {
  slug: string;
  image_url: string | null;
}

class PositionConflict extends Error {}

function saveError(error: unknown): CatalogFormState {
  const duplicate = error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY";
  if (error instanceof PositionConflict || (duplicate && error.message.includes("uq_collections_sort_order"))) {
    return fieldError("sortOrder", positionTaken);
  }
  if (duplicate) return fieldError("slug", "That collection URL is already in use. Choose a different slug.");
  if (error instanceof MediaUploadError) return fieldError("imageUrl", error.message);
  console.error("Unable to save collection", error);
  return { error: "The collection couldn’t be saved. Please try again." };
}

async function finishChange(administratorId: string, id: string, action: string, summary: string) {
  const metadata = await getRequestMetadata();
  await writeAuditLog({ administratorId, action, entityType: "collection", entityId: id, summary, ipAddress: metadata.ipAddress });
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}

export async function saveCollectionAction(
  id: string | null, _previous: CatalogFormState, formData: FormData,
): Promise<CatalogFormState> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  if (id !== null && !isDatabaseId(id)) return { error: "Invalid collection." };
  const parsed = parseCollection(formData);
  if (!parsed.success) return { fieldErrors: validationErrors(parsed.error) };
  const item = parsed.data;
  const written: StoredMediaAsset[] = [];
  let result: { id: string; removed?: string | null };
  try {
    result = await withTransaction(async (connection) => {
      // Read the latest positions under lock so simultaneous automatic saves serialize.
      const rows = await selectRows<PositionRow>(
        "SELECT CAST(id AS CHAR) AS id, slug, image_url, sort_order FROM collections ORDER BY collections.id FOR UPDATE",
        [], connection,
      );
      const existing = rows.find((row) => row.id === id);
      if (id && (!existing || !isCategoryCollectionSlug(existing.slug))) throw new Error("Collection unavailable.");
      const order = resolveCollectionPosition(rows, item.sortOrder, id ?? undefined);
      if (order === null) throw new PositionConflict();

      const stored = await storeMediaFiles(submittedMediaFiles(formData, "imageUrl"), {
        uploadedBy: administrator.id, connection, expectedType: "image", folder: "collections/images",
        altTexts: [`${item.name} collection image`], maximumFiles: 1,
      });
      written.push(...stored);
      const allowed = new Set(existing?.image_url ? [existing.image_url] : []);
      const [imageUrl = null] = mergeMediaSubmission(formData, "imageUrl", stored, allowed);
      const values = [item.name, item.slug, item.description, imageUrl, item.status, order, item.seoTitle, item.seoDescription];
      if (!existing) {
        const inserted = await executeMutation(
          `INSERT INTO collections (name, slug, description, image_url, status, sort_order, seo_title, seo_description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, values, connection,
        );
        const collectionId = String(inserted.insertId);
        await syncPageSectionSeoTitleDescription(
          connection,
          storefrontCollectionDatabaseKey(collectionId),
          item.seoTitle,
          item.seoDescription,
        );
        return { id: collectionId };
      }
      await executeMutation(
        `UPDATE collections SET name = ?, slug = ?, description = ?, image_url = ?, status = ?,
         sort_order = ?, seo_title = ?, seo_description = ? WHERE id = ?`,
        [...values, existing.id], connection,
      );
      await syncPageSectionSeoTitleDescription(
        connection,
        storefrontCollectionDatabaseKey(existing.id),
        item.seoTitle,
        item.seoDescription,
      );
      if (existing.slug !== item.slug) await renameLinks(connection, existing.slug, item.slug);
      return { id: existing.id, removed: imageUrl === existing.image_url ? null : existing.image_url };
    });
  } catch (error) {
    await removeStoredMediaFiles(written);
    return saveError(error);
  }
  if (result.removed) {
    await cleanupUnreferencedMediaUrls([result.removed]).catch((error) => console.error("Unable to remove replaced collection media", error));
  }
  await finishChange(administrator.id, result.id, id ? "COLLECTION_UPDATE" : "COLLECTION_CREATE",
    `${id ? "Updated" : "Created"} collection ${item.name}`);
  redirect("/admin/collections?saved=1");
}

export async function setCollectionStatusAction(id: string, nextStatus: "DRAFT" | "ARCHIVED"): Promise<void> {
  const administrator = await requireAdministrator(["OWNER", "MANAGER"]);
  if (!isDatabaseId(id) || (nextStatus !== "DRAFT" && nextStatus !== "ARCHIVED")) return;
  const result = await executeMutation("UPDATE collections SET status = ? WHERE id = ? AND slug NOT IN ('sale', 'bundles')", [nextStatus, id]);
  if (result.affectedRows) {
    await finishChange(administrator.id, id, "COLLECTION_STATUS_UPDATE", `${nextStatus === "ARCHIVED" ? "Archived" : "Restored"} collection`);
  }
}
