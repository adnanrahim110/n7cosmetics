import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { useCatalogField } from "./CatalogForm";
import CustomSelect from "./CustomSelect";

const input = "mt-2 min-h-11 w-full scroll-mb-48 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-500 focus:border-amber-700 focus:outline-2 focus:outline-amber-700 aria-invalid:border-red-700 aria-invalid:focus:outline-red-700";

export function CatalogInput({ name, className, liveError, ...props }: ComponentProps<"input"> & { name: string; liveError?: string }) {
  const field = useCatalogField(name, props["aria-describedby"], liveError);
  return (
    <>
      <input {...props} {...field.attributes} name={name} className={cn(input, className)} />
      {field.error}
    </>
  );
}

export function CatalogTextarea({ name, className, ...props }: ComponentProps<"textarea"> & { name: string }) {
  const field = useCatalogField(name, props["aria-describedby"]);
  return (
    <>
      <textarea {...props} {...field.attributes} name={name} className={cn(input, className)} />
      {field.error}
    </>
  );
}

export function CatalogSelect({ name, className, onChange, ...props }: ComponentProps<typeof CustomSelect> & { name: string }) {
  const field = useCatalogField(name, props["aria-describedby"]);
  return (
    <div className={cn("min-w-0", className)}>
      <CustomSelect {...props} {...field.attributes} name={name}
        triggerClassName="min-h-11 scroll-mb-48 px-3 py-2 transition-none aria-invalid:border-red-700 focus-visible:outline-2 focus-visible:outline-amber-700"
        onChange={values => { onChange?.(values); field.changed(); }} />
      {field.error}
    </div>
  );
}
