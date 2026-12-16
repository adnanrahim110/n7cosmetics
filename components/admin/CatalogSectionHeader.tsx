import type { LucideIcon } from "lucide-react";

export default function SectionHeader({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-zinc-100 pb-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-800"><Icon size={17} /></span>
      <div><h2 className="font-body text-base font-semibold text-zinc-950">{title}</h2><p className="mt-1 text-xs leading-5 text-zinc-600">{description}</p></div>
    </div>
  );
}
