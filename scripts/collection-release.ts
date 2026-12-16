import type { Connection, RowDataPacket } from "mysql2";

export const categoryMigration = "047_category_positions.sql";

export async function categoryReleaseProjection(db: Connection) {
  const [rows] = await db.promise().query<RowDataPacket[]>(
    "SELECT id, collection_id, sort_order FROM categories ORDER BY collection_id, sort_order, name, id",
  );
  const last = new Map(rows.map(row => [row.collection_id, Number(row.sort_order)]));
  const moved = new Map<string, number>();
  for (const [index, row] of rows.entries()) {
    const previous = rows[index - 1];
    if (previous?.collection_id !== row.collection_id || previous.sort_order !== row.sort_order) continue;
    const next = Number(last.get(row.collection_id)) + 1;
    moved.set(row.id, next);
    last.set(row.collection_id, next);
  }
  return (_table: string, row: RowDataPacket) => {
    row.sort_order = moved.get(row.id) ?? row.sort_order;
    return row;
  };
}

export const collectionMigration = "046_dynamic_collections.sql";

const metadata = [
  { slug: "premium-collection", field: "seo_title",
    seed: "Premium Collection | N7 Cosmetics",
    live: "Premium Fragrance Collection | N7 Cosmetics" },
  { slug: "recreations", field: "seo_title",
    seed: "Recreations | N7 Cosmetics",
    live: "Fragrance Recreations | N7 Cosmetics" },
  { slug: "n7", field: "seo_description",
    seed: "Discover the N7 Collection: expressive fragrances selected for presence, individuality and lasting character.",
    live: "Discover the N7 Collection: a signature edit of expressive fragrances selected for presence, individuality, and lasting character." },
  { slug: "yusuf-bhai-originals", field: "seo_description",
    seed: "Distinctive compositions created to move with every mood, moment and personality. From luminous citrus to deep woods and enveloping oud, each fragrance is an…",
    live: "Explore 21 original Yusuf Bhai fragrances across the Noble, Teeb and Deja Vu collections, available from N7 Cosmetics in the UK." },
  { slug: "premium-collection", field: "seo_description",
    seed: "A considered edit of distinctive fragrances selected for depth, refinement and lasting presence. From polished woods to luminous signatures, every composition…",
    live: "Discover a private edit of distinctive Yusuf Bhai originals and elevated fragrance recreations, selected by N7 Cosmetics for lasting character." },
  { slug: "recreations", field: "seo_description",
    seed: "An expansive fragrance library inspired by celebrated scent profiles. Each composition revisits a familiar mood through the craftsmanship and character of the…",
    live: "Discover the Yusuf Bhai recreation collection: independent interpretations of celebrated fragrance profiles for him, her and everyone." },
];

// Project the exact expected values independently of migration 046. Fingerprint
// every other field unchanged, including all saved content and edit timestamps.
export async function collectionReleaseProjection(db: Connection) {
  const [rows] = await db.promise().query<RowDataPacket[]>(
    "SELECT id, slug, sort_order FROM collections ORDER BY sort_order, name, id",
  );
  const collections = rows.filter((row) => row.slug !== "sale");
  const pageKeys = new Map(collections.map((row) => [`collection-page:${row.slug}`, `collection:${row.id}`]));
  const saleId = rows.find((row) => row.slug === "sale")?.id;
  const taken = new Set<number>();
  const positions = new Map<string, number>();
  let maximum = collections.at(-1)?.sort_order ?? 0;
  for (const row of collections) {
    positions.set(row.id, taken.has(row.sort_order) ? ++maximum : row.sort_order);
    taken.add(row.sort_order);
  }

  return (table: string, row: RowDataPacket) => {
    if (table === "collections") {
      if (row.slug === "sale") return null;
      row.sort_order = positions.get(row.id);
      for (const { slug, field, seed, live } of metadata) {
        if (row.slug === slug && (row[field] === null || row[field] === seed)) row[field] = live;
      }
      row.storefront_template = metadata.some(({ slug }) => slug === row.slug) ? row.slug : "standard";
    } else if (table === "page_sections") {
      if (row.page_key === "collection-page:sale") return null;
      row.page_key = pageKeys.get(row.page_key) ?? row.page_key;
    } else if (saleId !== undefined && row.collection_id === saleId) {
      // Only the removed collection's product and discount join rows cascade.
      return null;
    }
    return row;
  };
}
