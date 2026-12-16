import type { RowDataPacket } from "mysql2/promise";
import { NextResponse } from "next/server";
import { isCollectionPosition } from "@/lib/admin/collection-form";
import { isDatabaseId } from "@/lib/admin/form";
import { getCurrentAdministrator } from "@/lib/auth/session";
import { selectOne } from "@/lib/db/query";

export async function GET(request: Request) {
  const user = await getCurrentAdministrator();
  if (!user || (user.role !== "OWNER" && user.role !== "MANAGER")) {
    return NextResponse.json({ error: "Access denied." }, { status: user ? 403 : 401 });
  }
  const params = new URL(request.url).searchParams;
  const raw = params.get("position");
  const id = params.get("id");
  const parent = params.get("collectionId");
  if ((parent !== null && !isDatabaseId(parent)) || !raw?.trim() || !isCollectionPosition(Number(raw)) || (id !== null && !isDatabaseId(id))) {
    return NextResponse.json({ error: "Invalid position." }, { status: 400 });
  }
  const taken = parent
    ? await selectOne<RowDataPacket>(
        "SELECT 1 FROM categories WHERE collection_id = ? AND sort_order = ? AND id != ? LIMIT 1",
        [parent, Number(raw), id ?? "0"],
      )
    : await selectOne<RowDataPacket>(
        "SELECT 1 FROM collections WHERE sort_order = ? AND id != ? LIMIT 1",
        [Number(raw), id ?? "0"],
      );
  return NextResponse.json({ available: !taken }, { headers: { "Cache-Control": "private, no-store" } });
}
