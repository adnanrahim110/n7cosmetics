import { visibleProductSql } from "@/lib/commerce/product-status";
import type { RowDataPacket } from "mysql2/promise";
import { NextResponse } from "next/server";
import { storefrontDestinations, type DestinationValue } from "@/lib/admin/destination";
import { getCurrentAdministrator } from "@/lib/auth/session";
import { selectRows } from "@/lib/db/query";
import { getAvailableSaleNavigationItems } from "@/lib/commerce/sales";
import { listCollections } from "@/lib/commerce/collection-records";
import { getAvailableCategoryLinks } from "@/lib/commerce/categories";

interface ProductDestinationRow extends RowDataPacket {
  name: string;
  slug: string;
  product_type: "STANDARD" | "BUNDLE";
  sku: string | null;
  image_url: string | null;
}

function matchesStatic(destination: DestinationValue, query: string): boolean {
  if (!query) return true;
  return `${destination.label} ${destination.href} ${destination.description ?? ""}`.toLowerCase().includes(query);
}

export async function GET(request: Request) {
  const administrator = await getCurrentAdministrator();
  if (!administrator) return NextResponse.json({ error: "Sign in to search destinations." }, { status: 401 });
  if (administrator.role !== "OWNER" && administrator.role !== "MANAGER") return NextResponse.json({ error: "You do not have permission to edit storefront destinations." }, { status: 403 });

  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100).toLowerCase() ?? "";
  const pattern = `%${query}%`;
  const [products, sales, categories, collections] = await Promise.all([selectRows<ProductDestinationRow>(
    `SELECT p.name, p.slug, p.product_type, v.sku,
       (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.sort_order, pi.id LIMIT 1) AS image_url
     FROM products p
     LEFT JOIN product_variants v ON v.product_id = p.id AND v.is_default = 1
     WHERE ${visibleProductSql}
       AND (? = '' OR LOWER(p.name) LIKE ? OR LOWER(p.slug) LIKE ? OR LOWER(COALESCE(v.sku, '')) LIKE ?)
     ORDER BY p.featured DESC, p.name
     LIMIT 12`,
    [query, pattern, pattern, pattern],
  ), getAvailableSaleNavigationItems(), getAvailableCategoryLinks(), listCollections()]);

  const saleDestination: DestinationValue | null = sales.length ? {
    label: "Sale",
    href: "/sale",
    kind: "page",
    description: `Dropdown with ${sales.length} active ${sales.length === 1 ? "sale" : "sales"}`,
  } : null;
  const saleMatchesQuery = saleDestination && (
    matchesStatic(saleDestination, query)
    || sales.some((sale) => sale.name.toLowerCase().includes(query))
  );

  const destinations: DestinationValue[] = [
    ...storefrontDestinations.filter((destination) => matchesStatic(destination, query)),
    ...collections.map((collection): DestinationValue => ({
      label: collection.name, href: `/${collection.slug}`, kind: "page",
      description: "Collection page", mediaUrl: collection.image_url,
    })).filter((destination) => matchesStatic(destination, query)),
    ...(saleMatchesQuery && saleDestination ? [saleDestination] : []),
    ...categories.filter((category) => !query || `${category.name} ${category.collectionName} ${category.href}`.toLowerCase().includes(query)).map((category) => ({
      label: category.name,
      href: category.href, kind: "page" as const, description: `Category page · ${category.collectionName}`, mediaUrl: category.image,
    })),
    ...products.map((product) => ({
      label: product.name,
      href: product.product_type === "BUNDLE" ? `/bundles/${product.slug}` : `/products/${product.slug}`,
      kind: "product" as const,
      description: product.product_type === "BUNDLE"
        ? (product.sku ? `Bundle · ${product.sku}` : "Bundle page")
        : (product.sku ? `Product · ${product.sku}` : "Product page"),
      mediaUrl: product.image_url,
    })),
  ];

  return NextResponse.json({ destinations }, { headers: { "Cache-Control": "private, no-store" } });
}
