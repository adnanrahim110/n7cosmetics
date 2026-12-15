"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";

interface BundleHeroSlide {
  name: string;
  href: string;
  image: string;
  alt: string;
}

interface BundleHeroGalleryProps {
  slides: BundleHeroSlide[];
}

const arrowClassName =
  "grid size-11 place-items-center text-primary-100 first:rounded-l-full last:rounded-r-full hover:bg-primary-200 hover:text-[#211310] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-200 active:bg-primary-300 active:text-[#211310]";

export default function BundleHeroGallery({ slides }: BundleHeroGalleryProps) {
  const [index, setIndex] = useState(0);
  const [failedImage, setFailedImage] = useState<string>();
  const count = slides.length;
  const current = index % count;
  const slide = slides[current];
  if (!slide) return null;

  function move(step: number) {
    setIndex((position) => (position + step + count) % count);
  }

  return (
    <figure
      aria-label="Featured bundles"
      aria-roledescription={count > 1 ? "carousel" : undefined}
      className="relative min-w-0"
    >
      <div className="relative grid aspect-video place-items-center bg-white">
        {slide.image && failedImage !== slide.image ? (
          <Image
            key={slide.image}
            src={slide.image}
            alt={slide.alt}
            fill
            sizes="(min-width: 1440px) 742px, (min-width: 1280px) calc(58vw - 93px), (min-width: 1024px) calc(58vw - 79px), (min-width: 640px) calc(100vw - 64px), calc(100vw - 40px)"
            loading="eager"
            fetchPriority="high"
            className="object-contain"
            onError={() => setFailedImage(slide.image)}
          />
        ) : (
          <span className="text-sm text-dark-600">Image unavailable</span>
        )}
      </div>
      <figcaption className="mt-3 flex flex-col gap-3 sm:mt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {current + 1} of {count}, {slide.name}
        </span>
        {/* Reserve space for the longest name so the controls stay in place. */}
        <div className="grid min-w-0">
          {slides.map((item, position) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "col-start-1 row-start-1 flex items-center justify-between gap-3 font-heading text-lg leading-snug wrap-anywhere after:absolute after:inset-0 hover:text-primary-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-200 active:text-primary-400 sm:justify-start xl:text-xl",
                position !== current && "invisible",
              )}
            >
              {item.name}
              <ArrowUpRight aria-hidden="true" className="size-5 shrink-0 text-primary-300" />
            </Link>
          ))}
        </div>
        {count > 1 && (
          <div className="relative flex shrink-0 items-center justify-center gap-4 self-center rounded-full inset-ring inset-ring-primary-200/50">
            <button
              type="button"
              aria-label="Previous featured bundle"
              className={arrowClassName}
              onClick={() => move(-1)}
            >
              <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={1.5} />
            </button>
            <span aria-hidden="true" className="text-sm font-medium tracking-widest tabular-nums">
              {String(current + 1).padStart(2, "0")}
              <span className="mx-2 text-primary-300/70">/</span>
              <span className="text-primary-200">{String(count).padStart(2, "0")}</span>
            </span>
            <button
              type="button"
              aria-label="Next featured bundle"
              className={arrowClassName}
              onClick={() => move(1)}
            >
              <ArrowRight aria-hidden="true" className="size-5" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </figcaption>
    </figure>
  );
}
