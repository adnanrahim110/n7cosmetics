import ProductCodeBar from "@/components/ui/ProductCodeBar";
import Title from "@/components/ui/Title";
import type { StorefrontBundleComponent } from "@/lib/commerce/bundles";
import { Check } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface BundleIncludedProductsProps {
  products: readonly StorefrontBundleComponent[];
}

export default function BundleIncludedProducts({ products }: BundleIncludedProductsProps) {
  return (
    <section className="mt-7 border-y border-black/12 py-6" aria-labelledby="bundle-products-title">
      <div className="flex items-end justify-between gap-4">
        <Title id="bundle-products-title" text="Included products" tone="gold" variant="small" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-black/35">
          {products.length} selected
        </span>
      </div>
      {products.length ? (
        <ul className="mt-5 grid auto-cols-[minmax(5.5rem,1fr)] grid-flow-col gap-2 overflow-x-auto">
          {products.map((product) => (
            <li className="@container" key={product.variantId}>
              <Link
                className="group relative flex h-full flex-col items-center gap-2 border border-black/10 bg-white/35 p-2 text-center hover:border-[#8d6745]/45 hover:bg-white/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#7a5d38] active:bg-white/80 @min-[10rem]:flex-row @min-[10rem]:text-left"
                href={`/products/${product.slug}`}
              >
                <span className="relative size-12 shrink-0 overflow-hidden bg-[#e8dfd1]">
                  <Image alt={product.imageAlt} className="object-contain p-1" fill sizes="48px" src={product.image} />
                </span>
                <span className="w-full min-w-0 wrap-anywhere">
                  <ProductCodeBar code={product.productCode} className="mx-auto mb-1 px-1 tracking-normal @min-[10rem]:mx-0" compact />
                  <span className="flex items-start justify-center gap-1 @min-[10rem]:justify-between">
                    <span className="font-heading text-sm leading-tight group-hover:text-[#7a5d38]">{product.name}</span>
                    <Check aria-hidden="true" className="absolute top-1 right-1 size-3 shrink-0 text-[#66704b] @min-[10rem]:static" />
                  </span>
                  <span className="mt-1 block text-[10px] uppercase tracking-[0.12em] text-black/60">
                    {product.quantity > 1 ? `${product.quantity} × ` : ""}{product.variantTitle}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-red-700">This bundle is being prepared and cannot be purchased yet.</p>
      )}
    </section>
  );
}
