import { cn } from "@/lib/cn";

interface BundlePriceProps {
  pricePence: number;
  individualTotalPence?: number;
  variant: "card" | "detail";
}

const pounds = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

export default function BundlePrice({ pricePence, individualTotalPence, variant }: BundlePriceProps) {
  const isDetail = variant === "detail";
  const hasSaving = individualTotalPence !== undefined && individualTotalPence > pricePence;

  return (
    <p className={cn(
      "flex w-full flex-wrap items-center gap-x-3 wrap-anywhere tabular-nums",
      isDetail
        ? "mt-7 gap-y-2 border-b border-black/12 pb-7 sm:gap-x-4"
        : "mt-auto justify-center gap-y-1 pt-1 card-desktop:mb-3",
    )}>
      {hasSaving ? (
        <s className={cn("font-medium text-[#6b6259] line-through", isDetail ? "text-base sm:text-lg" : "text-sm")}>
          <span className="sr-only">Bought separately </span>
          {pounds.format(individualTotalPence / 100)}
        </s>
      ) : null}
      <strong className={cn("font-bold tracking-tight text-[#1A1A1A]", isDetail ? "text-3xl sm:text-4xl" : "text-2xl")}>
        <span className="sr-only">Bundle price </span>
        {pounds.format(pricePence / 100)}
      </strong>
      {hasSaving ? (
        <span className={cn("rounded-sm bg-[#dfe9dc] px-2 py-1 text-xs font-semibold text-[#28523b]", isDetail && "sm:text-sm")}>
          {pounds.format((individualTotalPence - pricePence) / 100)} saved
        </span>
      ) : null}
    </p>
  );
}
