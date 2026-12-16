import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { updateCollectionLinks } from "../commerce/collection-navigation";
import { executeMutation, selectRows } from "../db/query";

export async function renameLinks(connection: PoolConnection, oldSlug: string, newSlug: string) {
  const rows = await selectRows<RowDataPacket & { id: string; content_json: unknown }>(
    "SELECT CAST(id AS CHAR) AS id, content_json FROM page_sections WHERE page_key IN ('global', 'home') FOR UPDATE",
    [], connection,
  );
  for (const row of rows) {
    const content = typeof row.content_json === "string" ? JSON.parse(row.content_json) : row.content_json;
    const next = JSON.stringify(updateCollectionLinks(content, oldSlug, newSlug));
    if (next !== JSON.stringify(content)) {
      await executeMutation("UPDATE page_sections SET content_json = ? WHERE id = ?", [next, row.id], connection);
    }
  }
}
