import { ArrowDown } from "lucide-react";
import { slugify } from "@/lib/admin/form";
import { cn } from "@/lib/cn";
import { productImageAlt } from "@/lib/commerce/product-image";
import type { StorefrontCollectionPageContent } from "@/lib/storefront-pages/config";
import BundleHeroGallery from "./BundleHeroGallery";

interface BundleHeroProps {
  content: StorefrontCollectionPageContent;
}

export default function BundleHero({ content }: BundleHeroProps) {
  const { eyebrow, title, statement, intro } = content.pageConfiguration.hero;
  const products = content.heroProducts?.length ? content.heroProducts : content.products;
  const slides = products.slice(0, 3).map((product) => {
    const slug = product.slug ?? slugify(product.name);
    return {
      name: product.name,
      href: product.productType === "BUNDLE" ? `/bundles/${slug}` : `/products/${slug}`,
      image: product.image,
      alt: productImageAlt(product),
    };
  });

  return (
    <section aria-labelledby="bundles-title" className="bg-[#211310] text-primary-50">
      <div className="mx-auto max-w-360 px-5 pt-46 sm:px-8 sm:pt-50 lg:px-12 xl:pt-54">
        <div
          className={cn(
            "grid items-center gap-8 pb-8 sm:pb-10",
            slides.length > 0 && "lg:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] lg:gap-10 xl:gap-16",
          )}
        >
          <div className="min-w-0 max-w-2xl wrap-anywhere">
            {eyebrow && (
              <p className="mb-4 flex items-center gap-3 text-[10px] font-semibold tracking-[0.22em] text-primary-300 uppercase sm:text-xs">
                <span aria-hidden="true" className="h-px w-8 shrink-0 bg-primary-300" />
                {eyebrow}
              </p>
            )}
            <h1
              id="bundles-title"
              className="font-heading text-[clamp(2.5rem,11vw,3.25rem)] leading-[1.04] tracking-tight text-primary-50 uppercase sm:text-6xl lg:text-[clamp(3rem,4.8vw,4.25rem)]"
            >
              {title.lead}{" "}
              {title.accent && (
                <span className="block text-primary-300 lowercase italic">{title.accent}</span>
              )}
            </h1>
            {statement && (
              <p className="mt-5 font-heading text-lg leading-snug text-balance sm:text-xl">
                {statement}
              </p>
            )}
            {intro && (
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-primary-50/80 xl:text-base">
                {intro}
              </p>
            )}
            <a
              href="#collection-index"
              className="mt-6 inline-flex min-h-12 items-center justify-center gap-5 bg-primary-200 px-6 py-3 text-xs font-semibold tracking-[0.14em] text-[#211310] uppercase hover:bg-primary-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-200 active:bg-primary-300"
            >
              Explore products
              <ArrowDown aria-hidden="true" className="size-4 shrink-0" />
            </a>
          </div>
          {slides.length > 0 && <BundleHeroGallery slides={slides} />}
        </div>
      </div>
    </section>
  );
}
