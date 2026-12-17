import type { NavigationItem, NavigationSide } from "@/content/global";
import { navigationSide, splitNavigation } from "@/lib/homepage/navigation";

export interface MenuEntry {
  key: string;
  name: string;
  href: string;
  image: string;
}

export interface NavigationLink {
  key: string;
  label: string;
  href: string;
  side: NavigationSide;
  type: "link" | "mega" | "dropdown";
  items: MenuEntry[];
}

export type SaleOption = Pick<MenuEntry, "name" | "href">;

export const typeLabels = {
  link: "Simple link",
  mega: "Mega menu",
  dropdown: "Dropdown",
};

export function editableNavigation(items: NavigationItem[]): NavigationLink[] {
  const groups = splitNavigation(items.map((item, index): NavigationLink => ({
    key: `existing-${index}`,
    label: item.label,
    href: item.href,
    side: navigationSide(item.side, index),
    type: item.type ?? "link",
    items: item.items?.map((sub, subIndex) => ({
      key: `existing-${index}-${subIndex}`,
      name: sub.name,
      href: sub.href,
      image: sub.image ?? "",
    })) ?? [],
  })));
  return [...groups.left, ...groups.right];
}

export function saleEntries(options: SaleOption[]): MenuEntry[] {
  return options.map(({ name, href }) => ({ key: href, name, href, image: "" }));
}

export function linkIssue(item: NavigationLink) {
  if (!item.label.trim()) return "Enter a display name.";
  if (!item.href) return "Choose a page for this link.";
  if (item.href === "/sale" && !item.items.length) return "Select at least one sale.";
  if (item.type !== "link" && item.items.some(sub => !sub.name.trim() || !sub.href)) {
    return "Choose a page and enter a display name for each menu item.";
  }
  return "";
}
