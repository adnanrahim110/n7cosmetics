import { GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import type { NavigationSide } from "@/content/global";
import { cn } from "@/lib/cn";
import { linkIssue, typeLabels, type NavigationLink } from "./navigation-items";
import type { useNavigationDrag } from "./useNavigationDrag";

interface Props {
  side: NavigationSide;
  items: NavigationLink[];
  expanded: string | null;
  invalid: string | null;
  sortable: Pick<ReturnType<typeof useNavigationDrag>, "drag" | "handle">;
  canAdd: boolean;
  canRemove: boolean;
  onAdd: () => void;
  onRemove: (key: string) => void;
  onEdit: (key: string) => void;
  onInvalid: (key: string) => void;
  onRename: (key: string, label: string) => void;
}

const control = "grid size-11 shrink-0 place-items-center rounded-md text-zinc-600 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800";
const marker = "absolute inset-x-0 h-1 rounded-full bg-amber-700";

export default function NavigationColumn({
  side, items, expanded, invalid, sortable, canAdd, canRemove, onAdd, onRemove, onEdit, onInvalid, onRename,
}: Props) {
  const { drag, handle } = sortable;
  const title = side === "left" ? "Left of logo" : "Right of logo";
  const destination = drag?.target?.side === side ? drag.target.index : undefined;
  const remaining = items.filter(item => item.key !== drag?.key);
  const before = destination === undefined ? undefined : remaining[destination]?.key;

  return (
    <section data-nav-side={side} aria-label={title} className={cn(
      "min-w-0 rounded-xl border border-zinc-200 bg-zinc-50 p-2 sm:p-3",
      destination !== undefined && "border-amber-700 bg-amber-50",
    )}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
          {title}
          <span className="rounded-md bg-zinc-200 px-2 py-1 text-xs tabular-nums text-zinc-700">{items.length}</span>
        </h4>
        <button type="button" disabled={!canAdd} aria-label={`Add link on the ${side}`} onClick={onAdd}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2 text-xs font-semibold text-zinc-800 hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-amber-800 disabled:cursor-not-allowed disabled:opacity-50">
          <Plus aria-hidden size={16} /> Add link
        </button>
      </div>
      <ol className="relative space-y-2">
        {items.map((item, index) => {
          const active = expanded === item.key;
          const name = item.label || `${side} link ${index + 1}`;
          const error = linkIssue(item);
          return (
            <li key={item.key} data-nav-row={item.key} className={cn(
              "relative flex items-center rounded-lg border border-zinc-200 bg-white",
              active && "border-zinc-600",
              drag?.key === item.key && "border-amber-700 bg-amber-100",
              invalid === item.key && error && "border-red-700",
            )}>
              {item.key === before && <span aria-hidden className={cn(marker, "-top-2")} />}
              <button {...handle(item)} type="button" aria-label={`Move ${name}`} aria-describedby="navigation-drag-help"
                className={cn(control, "touch-none cursor-grab select-none active:cursor-grabbing")} title="Drag to move">
                <GripVertical aria-hidden size={18} />
              </button>
              <div className="min-w-0 flex-1 py-1">
                <input aria-label={`${title} link ${index + 1} display name`} maxLength={120} required
                  className="min-h-11 w-full min-w-0 rounded-md border border-transparent bg-transparent px-1 text-sm font-medium text-zinc-900 placeholder:text-zinc-500 hover:border-zinc-300 focus:border-amber-700 focus:outline-2 focus:outline-amber-700"
                  value={item.label} onChange={event => onRename(item.key, event.target.value)}
                  ref={input => { input?.setCustomValidity(error); }} onInvalid={() => onInvalid(item.key)}
                  aria-invalid={invalid === item.key && !!error} placeholder="Display name" />
                <p className="truncate px-1 pb-1 text-xs text-zinc-600" title={item.href}>
                  {typeLabels[item.type]}{item.type !== "link" && ` (${item.items.length})`}{item.href && ` · ${item.href}`}
                </p>
              </div>
              <button type="button" aria-label={`${active ? "Close" : "Edit"} settings for ${name}`} aria-expanded={active}
                aria-controls={`settings-${item.key}`} onClick={() => onEdit(item.key)}
                className={cn(control, active && "bg-zinc-100 text-zinc-950")}>
                <Pencil aria-hidden size={16} />
              </button>
              <button type="button" aria-label={`Remove ${name}`} disabled={!canRemove} onClick={() => onRemove(item.key)}
                className={cn(control, "text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40")}>
                <Trash2 aria-hidden size={16} />
              </button>
            </li>
          );
        })}
        {!!items.length && destination === remaining.length && (
          <li role="presentation" aria-hidden className={cn(marker, "-bottom-1")} />
        )}
      </ol>
      {!items.length && (
        <p className="grid min-h-20 place-items-center rounded-lg border border-dashed border-zinc-400 p-3 text-center text-sm text-zinc-600">
          Drop a link here or add one.
        </p>
      )}
    </section>
  );
}
