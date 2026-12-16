import { cn } from "@/lib/cn";
import {
  editableProductStatuses,
  productStatusLabels,
  type EditableProductStatus,
} from "@/lib/commerce/product-status";

const selectedColors: Record<EditableProductStatus, string> = {
  DRAFT: "peer-checked:bg-zinc-700",
  COMING_SOON: "peer-checked:bg-amber-800",
  ACTIVE: "peer-checked:bg-emerald-800",
};

interface ProductStatusSwitcherProps {
  value: EditableProductStatus;
  onChange: (status: EditableProductStatus) => void;
  disabled: boolean;
}

export default function ProductStatusSwitcher({ value, onChange, disabled }: ProductStatusSwitcherProps) {
  return (
    <fieldset disabled={disabled} className="min-w-0 rounded-xl bg-zinc-100 p-1">
      <legend className="sr-only">Product status</legend>
      <div className="grid grid-cols-[1fr_auto_1fr] gap-1">
        {editableProductStatuses.map((status) => (
          <label key={status} className="cursor-pointer">
            <input
              type="radio"
              name="status"
              value={status}
              checked={value === status}
              onChange={() => onChange(status)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "grid min-h-11 min-w-11 place-items-center rounded-lg px-2 text-center text-xs font-semibold text-zinc-700 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-zinc-950 peer-disabled:cursor-wait hover:bg-zinc-200 sm:px-3",
                selectedColors[status],
              )}
            >
              {productStatusLabels[status]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
