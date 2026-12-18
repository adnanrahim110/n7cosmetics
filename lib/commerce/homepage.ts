import { listCollections } from "./collection-records";
import { visibleNavigation } from "./collection-navigation";
import { visibleProductSql } from "./product-status";
import { homeContent } from "@/content/home";
import { productsContent } from "@/content/products";
import { getAvailableSaleNavigationItems } from "@/lib/commerce/sales";
import { selectOne, selectRows } from "@/lib/db/query";
import { hasDatabaseConfig } from "@/lib/env";
import {
  defaultFooterContent,
  defaultHeaderContent,
  defaultHomepageConfiguration,
} from "@/lib/homepage/defaults";
import { normalizeFaqsContent } from "@/lib/homepage/faqs";
import {
  emptyStorefrontPageSeo,
  normalizeStorefrontPageSeo,
  type StorefrontPageSeoContent,
} from "@/lib/storefront-pages/seo";
import {
  applyHeroProductPresentations,
  normalizeHeroProductPresentations,
} from "@/lib/homepage/hero";
import type {
  FooterContent,
  HeaderContent,
  HomepageConfiguration,
  HomepageProduct,
  HomepageStorefrontContent,
} from "@/lib/homepage/types";
import type { RowDataPacket } from "mysql2/promise";
import {
  productCardColumns,
  productCardDetails,
  type ProductCardRow,
} from "./product-card";

interface SectionRow extends RowDataPacket {
  page_key: string;
  section_key: string;
  content_json: unknown;
}
interface SeoSectionRow extends RowDataPacket {
  content_json: unknown;
}
interface ProductRow extends RowDataPacket, ProductCardRow {
  id: string;
  slug: string;
  name: string;
  product_type: string;
  short_description: string | null;
  description: string | null;
  brand: string | null;
  inspired_by: string | null;
  product_code: string | null;
  audience: string;
  fragrance_notes_json: unknown;
  price_pence: number;
  variant_title: string | null;
  image_url: string | null;
  average_rating: number | string;
}
interface ProductIdRow extends RowDataPacket {
  id: string;
}

function object(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      return object(JSON.parse(value));
    } catch {
      return null;
    }
  }
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function merge<T extends object>(fallback: T, value: unknown): T {
  return { ...fallback, ...(object(value) ?? {}) };
}
function notes(value: unknown): string[] {
  if (Array.isArray(value))
    return value.filter((item): item is string => typeof item === "string");
  if (typeof value === "string") {
    try {
      return notes(JSON.parse(value));
    } catch {
      return [];
    }
  }
  return [];
}
function money(value: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 2,
  }).format(value / 100);
}

async function sectionRows(
  pageKey: "home" | "global",
): Promise<Map<string, unknown>> {
  if (!hasDatabaseConfig()) return new Map();
  const rows = await selectRows<SectionRow>(
    "SELECT page_key, section_key, content_json FROM page_sections WHERE page_key = ?",
    [pageKey],
  );
  return new Map(rows.map((row) => [row.section_key, row.content_json]));
}

export async function getGlobalStorefrontContent(forEditor = false): Promise<{
  activeCollectionSlugs: string[];
  header: HeaderContent;
  footer: FooterContent;
}> {
  const [rows, availableSales, collections] = await Promise.all([
    sectionRows("global"), getAvailableSaleNavigationItems(), listCollections("all"),
  ]);
  const activeCollectionSlugs = collections.filter((row) => row.status === "ACTIVE").map((row) => row.slug);
  const header = merge(defaultHeaderContent, rows.get("header"));
  const footer = merge(defaultFooterContent, rows.get("footer"));
  header.navigation = Array.isArray(header.navigation)
    ? header.navigation
    : defaultHeaderContent.navigation;
  if (!forEditor) {
    const hidden = new Set(collections.filter((row) => row.status !== "ACTIVE").map((row) => row.slug));
    header.navigation = visibleNavigation(header.navigation, hidden);
  }
  const availableByHref = new Map(
    availableSales.map((sale) => [sale.href, sale]),
  );
  header.navigation = header.navigation.flatMap((item) => {
    if (item.href !== "/sale") return [item];
    if (!availableSales.length) return [];
    const selected =
      item.items?.flatMap((subItem) => {
        const sale = availableByHref.get(subItem.href);
        return sale ? [{ name: sale.name, href: sale.href }] : [];
      }) ?? [];
    return [
      {
        side: item.side,
        label: item.label || "Sale",
        href: "/sale",
        type: "dropdown" as const,
        items: selected.length
          ? selected
          : availableSales.map((sale) => ({
              name: sale.name,
              href: sale.href,
            })),
      },
    ];
  });
  footer.legalLinks = Array.isArray(footer.legalLinks)
    ? footer.legalLinks
    : defaultFooterContent.legalLinks;
  return { header, footer, activeCollectionSlugs };
}

export async function getHomepageSeo(): Promise<StorefrontPageSeoContent> {
  if (!hasDatabaseConfig()) return emptyStorefrontPageSeo();
  const row = await selectOne<SeoSectionRow>(
    "SELECT content_json FROM page_sections WHERE page_key = 'home' AND section_key = 'seo' AND is_enabled = 1 LIMIT 1",
  );
  return normalizeStorefrontPageSeo(object(row?.content_json));
}

export async function getHomepageConfiguration(): Promise<HomepageConfiguration> {
  const rows = await sectionRows("home");
  const config: HomepageConfiguration = {
    intro: merge(
      defaultHomepageConfiguration.intro,
      rows.get("storefront-intro"),
    ),
    hero: merge(defaultHomepageConfiguration.hero, rows.get("hero")),
    signature: merge(
      defaultHomepageConfiguration.signature,
      rows.get("signature-fragrances"),
    ),
    brandFilm: merge(
      defaultHomepageConfiguration.brandFilm,
      rows.get("brand-film"),
    ),
    recreations: merge(
      defaultHomepageConfiguration.recreations,
      rows.get("recreations"),
    ),
    weekly: merge(
      defaultHomepageConfiguration.weekly,
      rows.get("fragrance-week"),
    ),
    scentStory: merge(
      defaultHomepageConfiguration.scentStory,
      rows.get("scent-story"),
    ),
    audience: merge(
      defaultHomepageConfiguration.audience,
      rows.get("audience-collections"),
    ),
    reviews: merge(defaultHomepageConfiguration.reviews, rows.get("reviews")),
    faqs: normalizeFaqsContent(
      rows.get("faqs"),
      defaultHomepageConfiguration.faqs,
    ),
    features: merge(
      defaultHomepageConfiguration.features,
      rows.get("features"),
    ),
    seo: normalizeStorefrontPageSeo(object(rows.get("seo"))),
  };
  config.hero.productIds = Array.isArray(config.hero.productIds)
    ? [
        ...new Set(
          config.hero.productIds.filter(
            (id): id is string =>
              typeof id === "string" && /^[1-9]\d*$/.test(id),
          ),
        ),
      ]
    : [];
  const selectedHeroIds = new Set(config.hero.productIds);
  config.hero.products = normalizeHeroProductPresentations(
    config.hero.products,
  ).filter((item) => selectedHeroIds.has(item.productId));
  config.audience.cards = Array.isArray(config.audience.cards)
    ? config.audience.cards
    : defaultHomepageConfiguration.audience.cards;
  config.reviews.reviews = Array.isArray(config.reviews.reviews)
    ? config.reviews.reviews
    : defaultHomepageConfiguration.reviews.reviews;
  config.features.items =
    Array.isArray(config.features.items) && config.features.items.length
      ? config.features.items
      : defaultHomepageConfiguration.features.items;
  if (
    hasDatabaseConfig() &&
    (!config.hero.productIds.length ||
      !config.signature.productIds.length ||
      !config.recreations.productIds.length ||
      !config.weekly.productId)
  ) {
    const [originals, recreations, weekly] = await Promise.all([
      selectRows<ProductIdRow>(
        `SELECT CAST(p.id AS CHAR) AS id FROM products p INNER JOIN product_collections pc ON pc.product_id = p.id INNER JOIN collections c ON c.id = pc.collection_id WHERE c.storefront_template = 'yusuf-bhai-originals' AND ${visibleProductSql} ORDER BY p.id LIMIT 8`,
      ),
      selectRows<ProductIdRow>(
        `SELECT CAST(p.id AS CHAR) AS id FROM products p INNER JOIN product_collections pc ON pc.product_id = p.id INNER JOIN collections c ON c.id = pc.collection_id WHERE c.storefront_template = 'recreations' AND ${visibleProductSql} ORDER BY p.id LIMIT 10`,
      ),
      selectRows<ProductIdRow>(
        `SELECT CAST(id AS CHAR) AS id FROM products p WHERE ${visibleProductSql} ORDER BY (name LIKE 'Devoir%') DESC, id LIMIT 1`,
      ),
    ]);
    if (!config.hero.productIds.length)
      config.hero.productIds = originals.slice(0, 5).map((row) => row.id);
    if (!config.signature.productIds.length)
      config.signature.productIds = originals.map((row) => row.id);
    if (!config.recreations.productIds.length)
      config.recreations.productIds = recreations.map((row) => row.id);
    if (!config.weekly.productId) config.weekly.productId = weekly[0]?.id ?? "";
  }
  return config;
}

async function productsByIds(ids: string[]): Promise<HomepageProduct[]> {
  if (!ids.length || !hasDatabaseConfig()) return [];
  const unique = [...new Set(ids.filter((id) => /^[1-9]\d*$/.test(id)))];
  if (!unique.length) return [];
  const placeholders = unique.map(() => "?").join(",");
  const rows = await selectRows<ProductRow>(
    `SELECT CAST(p.id AS CHAR) AS id, p.slug, p.name, p.product_type, p.short_description, p.description, p.brand, p.inspired_by, p.product_code, p.audience, p.fragrance_notes_json, v.price_pence, v.title AS variant_title, i.url AS image_url, COALESCE((SELECT AVG(pr.rating) FROM product_reviews pr WHERE pr.product_id = p.id AND pr.status = 'PUBLISHED'), 0) AS average_rating, ${productCardColumns} FROM products p INNER JOIN product_variants v ON v.product_id = p.id AND v.is_default = 1 LEFT JOIN product_images i ON i.id = (SELECT pi.id FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.sort_order, pi.id LIMIT 1) WHERE p.id IN (${placeholders}) AND ${visibleProductSql}`,
    unique,
  );
  const mapped = new Map<string, HomepageProduct>(
    rows.map((row) => [
      row.id,
      {
        ...productCardDetails(row),
        id: row.id,
        slug: row.slug,
        href:
          row.product_type === "BUNDLE"
            ? `/bundles/${row.slug}`
            : `/products/${row.slug}`,
        name: row.name,
        type:
          row.brand || (row.product_type === "BUNDLE" ? "Bundle" : "Perfume"),
        price: money(row.price_pence),
        pricePence: row.price_pence,
        rating: Number(row.average_rating) || 0,
        inspiredBy: row.inspired_by,
        productCode: row.product_code,
        audience: row.audience,
        image: row.image_url || "/imgs/products/5.png",
        description:
          row.description ||
          row.short_description ||
          "A distinctive N7 fragrance composed to leave a memorable signature.",
        tagline: row.inspired_by
          ? `Inspired by ${row.inspired_by}`
          : row.brand || "N7 Cosmetics",
        notes: notes(row.fragrance_notes_json),
        size: productCardDetails(row).size ?? "",
      },
    ]),
  );
  return ids
    .map((id) => mapped.get(id))
    .filter((product): product is HomepageProduct => Boolean(product));
}

function fallbackProducts(
  source: typeof productsContent.signature,
): HomepageProduct[] {
  return source.map((product, index) => ({
    id: String(product.id),
    slug: product.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
    name: product.name,
    type: product.type,
    price: product.price,
    pricePence: Math.round(Number(product.price.replace(/[^0-9.]/g, "")) * 100),
    rating: 0,
    inspiredBy: null,
    audience: "UNSPECIFIED",
    image: `/imgs/products/${(index % 8) + 1}.png`,
    description:
      "A meticulously crafted masterpiece inspired by the world's most iconic aromas, elevated with our signature touch.",
    tagline: "Essence of elegance",
    notes: [],
    size: "100 ml",
  }));
}

export async function getHomepageStorefrontContent(): Promise<HomepageStorefrontContent> {
  const configuration = await getHomepageConfiguration();
  // Paid standalone bottle sales in the last 90 days. Exclude refunded,
  // cancelled, returned and test orders; bundle components are not double-counted.
  const bestSellers = hasDatabaseConfig()
    ? await selectRows<ProductIdRow & { is_recreation: number }>(
        `SELECT CAST(p.id AS CHAR) AS id,
       EXISTS (SELECT 1 FROM product_collections pc INNER JOIN collections c ON c.id = pc.collection_id
         WHERE pc.product_id = p.id AND c.storefront_template = 'recreations') AS is_recreation
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     INNER JOIN products p ON p.id = oi.product_id AND p.status = 'ACTIVE' AND p.product_type = 'STANDARD'
     INNER JOIN product_variants v ON v.product_id = p.id AND v.is_default = 1 AND v.status = 'ACTIVE'
     WHERE o.payment_status = 'PAID' AND o.status NOT IN ('CANCELLED','REFUNDED','FAILED')
       AND o.fulfillment_status != 'RETURNED' AND o.placed_at >= DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 90 DAY)
       AND o.placed_at <= CURRENT_TIMESTAMP(3)
       AND NOT EXISTS (SELECT 1 FROM stripe_checkouts sc WHERE sc.order_id = o.id AND sc.stripe_mode = 'test')
       AND EXISTS (SELECT 1 FROM product_images image WHERE image.product_id = p.id)
     GROUP BY p.id HAVING SUM(oi.quantity) > 0 ORDER BY SUM(oi.quantity) DESC, p.id LIMIT 8`,
      )
    : [];
  const recreationIds = new Set(
    bestSellers
      .filter((product) => Number(product.is_recreation) === 1)
      .map((product) => product.id),
  );
  const bestSellerProducts = (
    await productsByIds(bestSellers.map((product) => product.id))
  ).map((product) => ({
    ...product,
    bestSeller: true,
    isRecreation: recreationIds.has(product.id),
  }));
  const [heroProducts, signatureProducts, recreationProducts, weeklyProducts] =
    await Promise.all([
      productsByIds(configuration.hero.productIds),
      productsByIds(configuration.signature.productIds),
      productsByIds(configuration.recreations.productIds),
      productsByIds(
        configuration.weekly.productId ? [configuration.weekly.productId] : [],
      ),
    ]);
  return {
    bestSellerProducts,
    configuration,
    heroProducts: heroProducts.length
      ? applyHeroProductPresentations(heroProducts, configuration.hero.products)
      : homeContent.hero.products.map((product, index) => ({
          id: `hero-${index}`,
          slug: product.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          name: product.name,
          type: "Perfume",
          price: "£0",
          pricePence: 0,
          rating: 0,
          inspiredBy: null,
          audience: "UNSPECIFIED",
          image: product.image,
          description: product.description,
          tagline: product.tagline,
          notes: [],
          size: "100 ml",
        })),
    signatureProducts: signatureProducts.length
      ? signatureProducts
      : fallbackProducts(productsContent.signature),
    recreationProducts: recreationProducts.length
      ? recreationProducts
      : fallbackProducts(productsContent.recreations),
    weeklyProduct: weeklyProducts[0] ?? null,
  };
}
