import { User } from "lucide-react";

const audienceLabels: Record<string, string> = {
  MEN: "Men",
  WOMEN: "Women",
  UNISEX: "Unisex",
};

export default function ProductOrientationTag({ audience }: { audience: string }) {
  return (
    <span className="inline-flex font-body max-w-full items-center border border-primary-400/40 bg-primary-400/40 px-2 py-1.5 text-xs tracking-wide text-primary-900 wrap-anywhere">
      <User className="mr-0.5" size={13} strokeWidth={2} />
      <strong className="mr-1">Orientation:</strong>{" "}
      {audienceLabels[audience]}
    </span>
  );
}
