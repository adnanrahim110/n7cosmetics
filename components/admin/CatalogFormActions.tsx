import type { ReactNode } from "react";
import { useCatalogField } from "./CatalogForm";
import Link from "next/link";
import { Save } from "lucide-react";
import { cn } from "@/lib/cn";
import { productStatusLabels, type ProductStatus } from "@/lib/commerce/product-status";

type CatalogStatus = ProductStatus | "HIDDEN";
const labels = { ...productStatusLabels, HIDDEN: "Hidden" };
const selectedColors: Record<CatalogStatus, string> = {
  HIDDEN: "peer-checked:bg-zinc-700",
  DRAFT: "peer-checked:bg-zinc-700",
  COMING_SOON: "peer-checked:bg-amber-800",
  ACTIVE: "peer-checked:bg-emerald-800",
  ARCHIVED: "peer-checked:bg-zinc-800",
};

interface Props<T extends CatalogStatus> {
  statuses: readonly T[];
  status: T;
  onChange: (status: T) => void;
  label: string;
  submitLabel: string;
  returnTo: string;
  disabled?: boolean;
  children?: ReactNode;
}

export default function CatalogFormActions<T extends CatalogStatus>({
  statuses, status, onChange, label, submitLabel, returnTo, disabled, children,
}: Props<T>) {
  const { pending, attributes, error } = useCatalogField("status");
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 px-3 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] backdrop-blur sm:px-7 lg:left-66">
      <div className={cn(
        "mx-auto flex max-w-[1500px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        children && "sm:flex-col sm:items-stretch lg:flex-row lg:items-center",
      )}>
        <fieldset disabled={pending} className="min-w-0 rounded-xl bg-zinc-100 p-1">
          <legend className="sr-only">{label}</legend>
          <div className={cn("grid gap-1", statuses.length === 2 ? "grid-cols-2" : "grid-cols-[1fr_auto_1fr]")}>
            {statuses.map((option) => (
              <label key={option} className="cursor-pointer">
                <input {...attributes} type="radio" name="status" value={option} checked={status === option} onChange={() => onChange(option)} className="peer sr-only" />
                <span className={cn(
                  "grid min-h-11 min-w-11 place-items-center rounded-lg px-2 text-center text-xs font-semibold text-zinc-700 peer-checked:text-white peer-aria-invalid:ring-2 peer-aria-invalid:ring-red-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-zinc-950 peer-disabled:cursor-wait hover:bg-zinc-200 sm:px-3",
                  selectedColors[option],
                )}>{labels[option]}</span>
              </label>
            ))}
          </div>
          {error}
        </fieldset>
        <div className={cn("flex items-center gap-2", children && "items-end sm:justify-end")}>
          {children}
          <Link className={cn("inline-flex min-h-11 items-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-4", children && "hidden sm:inline-flex")} href={returnTo}>Cancel</Link>
          <button className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-950 disabled:cursor-not-allowed disabled:opacity-60 sm:min-w-36 sm:px-5" disabled={pending || disabled} type="submit">
            <Save aria-hidden="true" size={16} />{pending ? "Saving…" : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
