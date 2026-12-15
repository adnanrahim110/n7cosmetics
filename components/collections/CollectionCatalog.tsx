"use client";

import ProductCard from "@/components/ui/ProductCard";
import Title from "@/components/ui/Title";
import { slugify } from "@/lib/admin/form";
import { cn } from "@/lib/cn";
import Link from "next/link";
import type { StorefrontCollectionPageContent } from "@/lib/storefront-pages/config";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  collectionEase,
  formatCollectionPrice,
  productBatchSize,
  productMatchesPriceBand,
  type CollectionDesign,
  type PriceBand,
  type SortOption,
} from "./collection-config";
import { CollectionComingSoonCard } from "./CollectionComingSoonCard";
import CollectionControls from "./CollectionControls";
import CollectionLoadingControls from "./CollectionLoadingControls";
import CollectionPagination from "./CollectionPagination";
import type { CollectionPagination as Pagination } from "@/lib/commerce/collection-pagination";

interface CollectionCatalogProps {
  collection: StorefrontCollectionPageContent;
  design: CollectionDesign;
  shouldReduceMotion?: boolean | null;
  pagination?: Pagination;
}

export default function CollectionCatalog({
  collection,
  design,
  shouldReduceMotion: shouldReduceMotionOverride,
  pagination,
}: CollectionCatalogProps) {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduceMotion =
    shouldReduceMotionOverride ?? prefersReducedMotion ?? false;
  const infiniteScrollTriggerRef = useRef<HTMLDivElement>(null);
  const [selectedCategories, setSelectedCategoriesState] = useState<string[]>(
    [],
  );
  const [selectedPriceBands, setSelectedPriceBandsState] = useState<
    PriceBand[]
  >([]);
  const [query, setQueryState] = useState("");
  const [sortBy, setSortByState] = useState<SortOption>("name");
  const [visibleCount, setVisibleCount] = useState(productBatchSize);
  const isBundle = collection.slug === "bundles";
  const animateProducts = !isBundle && !shouldReduceMotion;
  const usesPagination = Boolean(pagination) && !selectedCategories.length && !selectedPriceBands.length && !query.trim() && sortBy === "name";
  const usesInfiniteScroll = !usesPagination && collection.products.length > productBatchSize;
  const showCollectionControls =
    collection.products.length >= 12 &&
    collection.slug !== "bundles" &&
    collection.slug !== "sale";
  const detail = collection.pageConfiguration.detail;

  const categories = useMemo(
    () => [...new Set(collection.categories?.map((category) => category.name) ?? [])],
    [collection.categories],
  );

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const products = collection.products.filter((product) => {
      const categoryMatches =
        !selectedCategories.length ||
        (product.categoryNames ?? [product.category]).some((category) => selectedCategories.includes(category));
      const priceMatches =
        !selectedPriceBands.length ||
        selectedPriceBands.some((priceBand) =>
          productMatchesPriceBand(product.price, priceBand),
        );
      const queryMatches =
        !normalizedQuery ||
        product.name.toLowerCase().includes(normalizedQuery) ||
        product.category.toLowerCase().includes(normalizedQuery) ||
        product.categoryNames?.some((category) => category.toLowerCase().includes(normalizedQuery));
      return categoryMatches && priceMatches && queryMatches;
    });

    return [...products].sort((a, b) => {
      if (sortBy === "price-low") return a.price - b.price;
      if (sortBy === "price-high") return b.price - a.price;
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
      return collection.products.indexOf(a) - collection.products.indexOf(b);
    });
  }, [
    collection.products,
    query,
    selectedCategories,
    selectedPriceBands,
    sortBy,
  ]);

  const visibleProducts = usesPagination && pagination
    ? filteredProducts.slice(pagination.offset, pagination.end)
    : filteredProducts.slice(0, visibleCount);

  useEffect(() => {
    const trigger = infiniteScrollTriggerRef.current;

    if (
      !usesInfiniteScroll ||
      !trigger ||
      visibleCount >= filteredProducts.length
    )
      return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setVisibleCount((count) =>
          Math.min(count + productBatchSize, filteredProducts.length),
        );
      },
      { rootMargin: "420px 0px", threshold: 0.01 },
    );

    observer.observe(trigger);
    return () => observer.disconnect();
  }, [filteredProducts.length, usesInfiniteScroll, visibleCount]);

  const resetVisibleProducts = () => setVisibleCount(productBatchSize);
  const setSelectedCategories = (categories: string[]) => {
    setSelectedCategoriesState(categories);
    resetVisibleProducts();
  };
  const setSelectedPriceBands = (priceBands: PriceBand[]) => {
    setSelectedPriceBandsState(priceBands);
    resetVisibleProducts();
  };
  const setQuery = (value: string) => {
    setQueryState(value);
    resetVisibleProducts();
  };
  const setSortBy = (value: SortOption) => {
    setSortByState(value);
    resetVisibleProducts();
  };
  const resetControls = () => {
    setSelectedCategoriesState([]);
    setSelectedPriceBandsState([]);
    setQueryState("");
    setSortByState(pagination ? "name" : "featured");
    resetVisibleProducts();
  };

  return (
    <section
      id="collection-index"
      className="relative isolate scroll-mt-20 overflow-hidden bg-[#f3eee5] py-16 text-[#1c1814] sm:py-24 lg:py-32"
    >
      <span className="pointer-events-none absolute -right-7 top-18 -z-10 font-kindred text-[clamp(9rem,22vw,25rem)] uppercase leading-none text-[#2a2018]/2.5">
        INDEX
      </span>

      <div className="mx-auto max-w-360 px-5 sm:px-8 lg:px-12">
        <div className="mb-10 grid gap-7 sm:mb-14 sm:gap-8 lg:grid-cols-[1.2fr_0.72fr] lg:items-end">
          <div>
            <span className="mb-5 flex items-center gap-4 text-[9px] font-semibold uppercase tracking-[0.3em] text-[#8d6745]">
              <span
                className="h-px w-10"
                style={{ backgroundColor: design.accent }}
              />
              {detail.eyebrow}
            </span>
            <Title className="uppercase text-[#1d1814]" text={detail.title} tone="custom" />
          </div>
          <motion.div
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.85,
              delay: shouldReduceMotion ? 0 : 0.1,
              ease: collectionEase,
            }}
            className="lg:justify-self-end lg:text-right"
          >
            <p className="max-w-xl font-heading text-xl italic text-[#3b2e24]/66 sm:text-xl">
              &ldquo;{detail.description}&rdquo;
            </p>
            <p className="mt-4 text-[8px] font-semibold uppercase tracking-[0.26em] text-black/32">
              {detail.credit}
            </p>
          </motion.div>
        </div>

        {collection.categories?.length ? (
          <nav aria-label="Browse collection categories" className="mb-8 flex flex-wrap gap-2 sm:mb-10">
            {collection.categories.map((category) => (
              <Link key={category.id} href={category.href} className="border border-[#967C55]/30 bg-[#faf6ef] px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6f5738] transition-colors hover:bg-[#967C55] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#967C55]">
                {category.name}
              </Link>
            ))}
          </nav>
        ) : null}

        {showCollectionControls ? (
          <CollectionControls
            collection={collection}
            design={design}
            categories={categories}
            showCategoryFilter={!collection.categoryId && categories.length > 0}
            selectedCategories={selectedCategories}
            setSelectedCategories={setSelectedCategories}
            selectedPriceBands={selectedPriceBands}
            setSelectedPriceBands={setSelectedPriceBands}
            query={query}
            setQuery={setQuery}
            sortBy={sortBy}
            setSortBy={setSortBy}
            onReset={resetControls}
          />
        ) : null}

        <AnimatePresence mode="popLayout">
          <motion.div
            key={`${selectedCategories.join(".")}-${selectedPriceBands.join(".")}-${query}-${sortBy}-${pagination?.page ?? 1}`}
            layout
            className={cn(
              "grid gap-x-5 sm:grid-cols-2 sm:gap-x-6 md:gap-x-8 lg:grid-cols-3 lg:gap-x-10",
              isBundle
                ? "grid-cols-1 gap-y-10 sm:gap-y-12 lg:gap-y-16"
                : "grid-cols-2 gap-y-5 sm:gap-y-18 lg:gap-y-22 xl:grid-cols-4",
            )}
          >
            {detail.comingSoon.enabled ? (
              <CollectionComingSoonCard
                content={detail.comingSoon}
                design={design}
                shouldReduceMotion={shouldReduceMotion}
              />
            ) : null}

            {visibleProducts.map((product, index) => (
              <motion.div
                key={`${product.name}-${product.category}`}
                layout={animateProducts}
                initial={animateProducts ? { opacity: 0, y: 42 } : false}
                whileInView={animateProducts ? { opacity: 1, y: 0 } : undefined}
                viewport={{ once: true, margin: "-65px" }}
                transition={animateProducts ? {
                  duration: 0.9,
                  delay: (index % 4) * 0.07,
                  ease: collectionEase,
                } : undefined}
                className="min-w-0"
              >
                <ProductCard
                  variant={isBundle ? "bundle" : "standard"}
                  product={{
                    slug: product.slug ?? slugify(product.name),
                    href:
                      product.productType === "BUNDLE"
                        ? `/bundles/${product.slug ?? slugify(product.name)}`
                        : `/products/${product.slug ?? slugify(product.name)}`,
                    name: product.name,
                    bundleProductNames: product.bundleProductNames,
                    individualTotalPence: product.individualTotalPence,
                    image: product.image,
                    price: formatCollectionPrice(product.price),
                    pricePence: Math.round(product.price * 100),
                    rating: product.rating ?? 0,
                    reviewCount: product.reviewCount,
                    size: product.size,
                    scentFamilies: product.scentFamilies,
                    isNew: product.isNew,
                    bestSeller: product.bestSeller,
                    inspiredBy: product.inspiredBy,
                    productCode: product.productCode,
                    audience: product.audience,
                  }}
                />
              </motion.div>
            ))}

            {!visibleProducts.length &&
            !(detail.comingSoon.enabled && !collection.products.length) ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="col-span-full flex min-h-90 flex-col items-center justify-center border-y border-black/12 text-center"
              >
                <span className="font-kindred text-7xl text-black/5.5">00</span>
                <span className="mt-4 text-[9px] font-semibold uppercase tracking-[0.3em] text-black/38">
                  {collection.products.length
                    ? "No composition matches this edit"
                    : "This edit is being prepared"}
                </span>
                {collection.products.length ? (
                  <button
                    type="button"
                    onClick={resetControls}
                    className="mt-6 border-b border-black/35 pb-1 text-[9px] font-semibold uppercase tracking-[0.22em] text-black"
                  >
                    Return to the complete collection
                  </button>
                ) : (
                  <p className="mt-5 max-w-md text-sm leading-7 text-black/48">
                    New additions will appear here as soon as they become
                    available.
                  </p>
                )}
              </motion.div>
            ) : null}
          </motion.div>
        </AnimatePresence>

        {usesPagination && pagination ? (
          <CollectionPagination pagination={pagination} pathname="/recreations" />
        ) : <CollectionLoadingControls
          usesInfiniteScroll={usesInfiniteScroll}
          visibleCount={visibleCount}
          totalCount={filteredProducts.length}
          design={design}
          shouldReduceMotion={shouldReduceMotion}
          triggerRef={infiniteScrollTriggerRef}
          onLoadMore={() =>
            setVisibleCount((count) => count + productBatchSize)
          }
        />}
      </div>
    </section>
  );
}
