import type { NavigationSide } from "../../content/global";

export const maxNavigationLinks = 12;

// Only headers saved before side selection use the original three-link split.
export function navigationSide(side: NavigationSide | undefined, index: number): NavigationSide {
  if (side === "left" || side === "right") return side;
  return index < 3 ? "left" : "right";
}

export function splitNavigation<T extends { side?: NavigationSide }>(items: readonly T[]) {
  const groups: Record<NavigationSide, T[]> = { left: [], right: [] };
  items.forEach((item, index) => groups[navigationSide(item.side, index)].push(item));
  return groups;
}

export interface NavigationPosition {
  side: NavigationSide;
  index: number;
}

interface MovableLink {
  key: string;
  side: NavigationSide;
}

// Positions are insertion slots in the destination with the moving link removed.
export function moveNavigationLink<T extends MovableLink>(
  items: T[], key: string, { side, index }: NavigationPosition,
): T[] {
  const link = items.find(item => item.key === key);
  if (!link) return items;
  const groups = splitNavigation(items.filter(item => item.key !== key));
  const target = groups[side];
  target.splice(Math.max(0, Math.min(index, target.length)), 0, { ...link, side });
  return [...groups.left, ...groups.right];
}

export function navigationThumbnailName(index: number, subIndex: number) {
  return `navigationThumbnail${index}-${subIndex}`;
}
