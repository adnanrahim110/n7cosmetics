"use client";

import { useState } from "react";
import { navigationSides, type NavigationItem, type NavigationSide } from "@/content/global";
import { maxNavigationLinks, moveNavigationLink, splitNavigation, type NavigationPosition } from "@/lib/homepage/navigation";
import { cn } from "@/lib/cn";
import NavigationColumn from "./NavigationColumn";
import NavigationSettings from "./NavigationSettings";
import { editableNavigation, linkIssue, type NavigationLink, type SaleOption } from "./navigation-items";
import { useNavigationDrag } from "./useNavigationDrag";

interface Props {
  defaultItems: NavigationItem[];
  saleOptions: SaleOption[];
}

export default function NavigationEditor({ defaultItems, saleOptions }: Props) {
  const [items, setItems] = useState(() => editableNavigation(defaultItems));
  const [expanded, setExpanded] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const groups = splitNavigation(items);
  const { board, instructions, drag, handle } = useNavigationDrag(items, move);

  function update(key: string, changes: Partial<NavigationLink>) {
    setItems(current => current.map(item => item.key === key ? { ...item, ...changes } : item));
  }

  function move(key: string, target: NavigationPosition) {
    setItems(current => moveNavigationLink(current, key, target));
  }

  function edit(key: string) {
    if (expanded === key) return closeSettings(key);
    setExpanded(key);
    requestAnimationFrame(() => {
      const panel = document.getElementById(`settings-${key}`);
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: "nearest" });
    });
  }

  function closeSettings(key: string) {
    setExpanded(null);
    board.current?.querySelector<HTMLButtonElement>(`[aria-controls="settings-${key}"]`)?.focus();
  }

  function add(side: NavigationSide) {
    if (items.length >= maxNavigationLinks) return;
    const key = crypto.randomUUID();
    const link: NavigationLink = { key, side, label: "", href: "", type: "link", items: [] };
    setItems(current => moveNavigationLink([...current, link], key, { side, index: current.length }));
    edit(key);
  }

  function remove(key: string) {
    if (items.length <= 1) return;
    setItems(current => current.filter(item => item.key !== key));
    if (expanded === key) setExpanded(null);
    if (invalid === key) setInvalid(null);
  }

  function revealError(key: string) {
    // The browser reports every invalid field. Open the first one in visual order.
    if (items.find(item => linkIssue(item))?.key !== key) return;
    setInvalid(key);
    setExpanded(key);
  }

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-zinc-900">Navigation links</h3>
        <span className="text-xs tabular-nums text-zinc-600">{items.length} of {maxNavigationLinks} links</span>
      </div>
      <p className="mb-3 text-sm leading-5 text-zinc-600">
        Drag the handles to reorder links or move them across the logo. Mobile shows the left list first, then the right.
      </p>
      <p id="navigation-drag-help" className="sr-only">
        Press Space to pick up a link. Use the arrow keys to change position or side, Space to drop, or Escape to cancel.
      </p>
      <input name="navigationJson" type="hidden" value={JSON.stringify(items.map(({ side, label, href, type, items }) => ({
        side, label, href, type,
        items: type === "link" ? [] : items.map(({ name, href }) => ({ name, href })),
      })))} />
      <div className={cn("grid gap-4 md:grid-cols-2", drag && "cursor-grabbing select-none")} ref={board}>
        {navigationSides.map(side => (
          <NavigationColumn key={side} side={side} items={groups[side]} sortable={{ drag, handle }}
            expanded={expanded} invalid={invalid} canAdd={items.length < maxNavigationLinks} canRemove={items.length > 1}
            onAdd={() => add(side)} onRemove={remove} onEdit={edit} onInvalid={revealError}
            onRename={(key, label) => update(key, { label })} />
        ))}
      </div>
      <p className="sr-only" role="status">{instructions}</p>
      {items.map((item, index) => {
        const opposite = item.side === "left" ? "right" : "left";
        return (
          <NavigationSettings key={item.key} item={item} index={index} open={expanded === item.key}
            error={invalid === item.key ? linkIssue(item) : ""} saleOptions={saleOptions}
            otherHrefs={items.filter(link => link.key !== item.key).map(link => link.href).filter(Boolean)}
            onUpdate={values => update(item.key, values)}
            onSwitchSide={() => move(item.key, { side: opposite, index: groups[opposite].length })}
            onClose={() => closeSettings(item.key)} />
        );
      })}
    </div>
  );
}
