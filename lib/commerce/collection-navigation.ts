import type { NavigationItem } from "../../content/global";

export function visibleNavigation(items: NavigationItem[], hidden: ReadonlySet<string>): NavigationItem[] {
  const visible = ({ href }: { href: string }) => !href.startsWith("/") || !hidden.has(href.split(/[/?#]/)[1]);
  return items.filter(visible).map((item) => {
    if (!item.items || item.href === "/sale") return item;
    const children = item.items.filter(visible);
    return children.length ? { ...item, items: children } : { href: item.href, label: item.label, side: item.side };
  });
}

export function updateCollectionLinks(content: unknown, oldSlug: string, newSlug: string): unknown {
  if (Array.isArray(content)) return content.map((item) => updateCollectionLinks(item, oldSlug, newSlug));
  if (!content || typeof content !== "object") return content;
  return Object.fromEntries(Object.entries(content).map(([key, value]) => {
    if (typeof value === "string" && /^(href|ctaUrl|linkUrl)$/i.test(key) &&
        value.startsWith(`/${oldSlug}`) && /^[/?#]?$/.test(value.charAt(oldSlug.length + 1))) {
      return [key, `/${newSlug}${value.slice(oldSlug.length + 1)}`];
    }
    return [key, updateCollectionLinks(value, oldSlug, newSlug)];
  }));
}
