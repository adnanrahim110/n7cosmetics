import ProductDetailActions from "@/components/commerce/ProductDetailActions";
import ProductStockStatus from "@/components/commerce/ProductStockStatus";
import BundleIncludedProducts from "@/components/commerce/product-page/BundleIncludedProducts";
import ProductGallery from "@/components/commerce/ProductGallery";
import ProductReviews from "@/components/commerce/ProductReviews";
import ProductInformationAccordion from "@/components/commerce/product-page/ProductInformationAccordion";
import ProductReturnsSummary from "@/components/commerce/product-page/ProductReturnsSummary";
import BundlePrice from "@/components/ui/BundlePrice";
import Title from "@/components/ui/Title";
import RatingStars from "@/components/commerce/RatingStars";
import { getStorefrontBundle } from "@/lib/commerce/bundles";
import { getProductReviewSummary } from "@/lib/commerce/reviews";
import { productStructuredData, structuredDataJson } from "@/lib/commerce/seo";
import { pageMetadata } from "@/lib/metadata";
import { ArrowLeft, BadgeCheck, Check, Clock3, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface BundlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BundlePageProps): Promise<Metadata> {
  const bundle = await getStorefrontBundle((await params).slug);
  if (!bundle) notFound();
  const description = bundle.seoDescription ?? bundle.shortDescription ?? bundle.description ?? `Explore the ${bundle.name} fragrance bundle from N7 Cosmetics in the UK.`;
  return pageMetadata({
    title: bundle.seoTitle ?? `${bundle.name} | N7 Cosmetics`,
    description,
    path: `/bundles/${bundle.slug}`,
    image: bundle.images[0],
  });
}

export default async function BundlePage({ params }: BundlePageProps) {
  const bundle = await getStorefrontBundle((await params).slug);
  if (!bundle) notFound();
  const reviewSummary = await getProductReviewSummary(bundle.id);
  const individualTotalPence = bundle.componentsAvailable
    ? bundle.components.reduce((total, item) => total + item.pricePence * item.quantity, 0)
    : undefined;
  const gallery = [
    ...bundle.images.map((image) => ({ url: image.url, type: "image" as const, alt: image.alt })),
    ...bundle.videos.map((video) => ({ url: video.url, type: "video" as const, alt: video.title })),
  ];
  const commerceProduct = {
    slug: bundle.slug,
    href: `/bundles/${bundle.slug}`,
    name: bundle.name,
    image: bundle.image,
    pricePence: bundle.pricePence,
  };

  return (
    <div className="min-h-screen bg-[#f3eee5] text-[#1c1814]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredDataJson(productStructuredData(bundle, reviewSummary)) }} />
      <main className="pb-16 pt-36 sm:pb-24 sm:pt-44">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-black/38">
            <Link className="inline-flex items-center gap-2 transition hover:text-black" href="/bundles"><ArrowLeft size={13} />Bundles</Link>
            <span aria-hidden="true">/</span>
            <span className="max-w-56 truncate text-black/62">{bundle.name}</span>
          </nav>

          <div className="mt-7 grid gap-10 lg:grid-cols-[1.06fr_0.94fr] lg:items-start lg:gap-14 xl:gap-20">
            <ProductGallery items={gallery} productName={bundle.name} />

            <div className="min-w-0 lg:sticky lg:top-28">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#8d6745]">N7 Cosmetics · Curated bundle</p>
              </div>
              <Title as="h1" className="mt-4 wrap-anywhere tracking-[-0.035em]" text={bundle.name} tone="ink" variant="subsection" />
              <a className="mt-5 inline-flex items-center gap-3 text-xs text-black/55 transition hover:text-black" href="#reviews">
                <RatingStars rating={reviewSummary.averageRating} size={14} />
                <span>{reviewSummary.totalReviews ? `${reviewSummary.averageRating.toFixed(1)} · ${reviewSummary.totalReviews} ${reviewSummary.totalReviews === 1 ? "review" : "reviews"}` : "No reviews yet"}</span>
              </a>
              <p className="mt-6 max-w-xl text-base font-light leading-7 text-black/62">{bundle.shortDescription ?? bundle.description ?? "A considered selection of N7 fragrances, curated to be enjoyed together."}</p>

              <BundleIncludedProducts products={bundle.components} />

              <BundlePrice variant="detail" pricePence={bundle.pricePence} individualTotalPence={individualTotalPence} />

              <div className="mt-6">
                <div className="flex items-end justify-between gap-4">
                  <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-black/45">Format</p><p className="mt-2 text-sm font-medium">{bundle.variantTitle}</p></div>
                  <ProductStockStatus slug={bundle.slug} />
                </div>
                <ProductDetailActions product={commerceProduct} />
              </div>

              <div className="mt-7 grid grid-cols-3 gap-px border border-black/10 bg-black/10">
                {[{ icon: Truck, label: "UK delivery" }, { icon: ShieldCheck, label: "Secure pay" }, { icon: BadgeCheck, label: "Authentic" }].map(({ icon: Icon, label }) => (
                  <div className="grid min-h-22 place-items-center bg-[#f3eee5] px-2 py-4 text-center" key={label}><Icon className="text-[#8d6745]" size={18} strokeWidth={1.4} /><span className="mt-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-black/46">{label}</span></div>
                ))}
              </div>

              <div className="mt-7 divide-y divide-black/12 border-y border-black/12">
                <ProductInformationAccordion title="About the bundle" defaultOpen>
                  <p className="whitespace-pre-line pb-5 text-sm font-light leading-7 text-black/58">{bundle.description ?? bundle.shortDescription ?? "A considered selection of N7 fragrances, curated to be enjoyed together."}</p>
                </ProductInformationAccordion>
                <ProductInformationAccordion title="Bundle details">
                  <dl className="grid grid-cols-2 gap-x-5 gap-y-3 pb-5 text-sm"><div><dt className="text-black/38">Format</dt><dd className="mt-1">{bundle.variantTitle}</dd></div><div><dt className="text-black/38">Products</dt><dd className="mt-1">{bundle.components.reduce((total, component) => total + component.quantity, 0)} included</dd></div>{bundle.weightGrams ? <div><dt className="text-black/38">Pack weight</dt><dd className="mt-1">{bundle.weightGrams} g</dd></div> : null}</dl>
                </ProductInformationAccordion>
                <ProductInformationAccordion title="Delivery & returns">
                  <p className="pb-4 text-sm font-light leading-7 text-black/58">Delivery options are calculated at checkout.</p>
                  <ProductReturnsSummary className="pb-4 text-sm leading-7" />
                </ProductInformationAccordion>
              </div>
            </div>
          </div>
        </div>

        <section className="bg-[#f3eee5] py-12 sm:py-16">
          <div className="mx-auto grid max-w-7xl gap-px bg-black/10 px-5 sm:grid-cols-3 sm:px-8">
            {[{ icon: PackageCheck, title: "Packed together", text: "Every included product is checked by the N7 team." }, { icon: Clock3, title: "Inventory confirmed", text: "Availability is verified when you order." }, { icon: Check, title: "Customer support", text: "Our team is here before and after delivery." }].map(({ icon: Icon, title, text }) => (
              <div className="flex gap-4 bg-[#f3eee5] py-5 sm:px-6" key={title}><Icon className="mt-0.5 shrink-0 text-[#8d6745]" size={19} strokeWidth={1.4} /><div><h3 className="font-body text-xs font-semibold uppercase tracking-[0.14em] text-[#1c1814]">{title}</h3><p className="mt-2 text-xs font-light leading-5 text-black/46">{text}</p></div></div>
            ))}
          </div>
        </section>
      </main>

      <ProductReviews productId={bundle.id} productName={bundle.name} productSlug={bundle.slug} summary={reviewSummary} />
    </div>
  );
}
