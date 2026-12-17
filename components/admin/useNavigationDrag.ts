import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { NavigationSide } from "@/content/global";
import type { NavigationPosition } from "@/lib/homepage/navigation";
import type { NavigationLink } from "./navigation-items";

interface Drag {
  key: string;
  mode: "keyboard" | "pointer";
  target: NavigationPosition | null;
}

function slotAt(board: HTMLElement, key: string, x: number, y: number): NavigationPosition | null {
  const column = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-nav-side]");
  if (!column || !board.contains(column)) return null;
  const side = column.dataset.navSide;
  if (side !== "left" && side !== "right") return null;
  let index = 0;
  for (const row of column.querySelectorAll<HTMLElement>("[data-nav-row]")) {
    if (row.dataset.navRow === key) continue;
    const rect = row.getBoundingClientRect();
    if (y < rect.top + rect.height / 2) break;
    index++;
  }
  return { side, index };
}

export function useNavigationDrag(items: NavigationLink[], move: (key: string, target: NavigationPosition) => void) {
  const board = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; y: number; id: number } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const moving = items.find(item => item.key === drag?.key);

  function cancel() {
    pointer.current = null;
    setDrag(null);
    setAnnouncement("Move cancelled.");
  }

  function finish(item: NavigationLink, target: NavigationPosition | null) {
    if (!target) return cancel();
    pointer.current = null;
    setDrag(null);
    move(item.key, target);
    setAnnouncement(`${item.label || "Link"} moved to ${target.side}, position ${target.index + 1}.`);
    requestAnimationFrame(() => {
      board.current?.querySelector<HTMLButtonElement>(`[data-nav-handle="${item.key}"]`)?.focus();
    });
  }

  const pointerKey = drag?.mode === "pointer" ? drag.key : null;
  useEffect(() => {
    const root = board.current;
    const main = root?.closest("main");
    if (!pointerKey || !root || !main) return;
    // The admin scrolls inside <main>. Keep long lists reachable with a captured touch pointer.
    let frame = 0;
    function scroll(container: HTMLElement, area: HTMLElement, key: string) {
      const point = pointer.current;
      if (!point) return;
      const { top, bottom } = container.getBoundingClientRect();
      const step = point.y < top + 48 ? -12 : point.y > bottom - 48 ? 12 : 0;
      if (step) {
        const before = container.scrollTop;
        container.scrollTop += step;
        if (container.scrollTop !== before) {
          const target = slotAt(area, key, point.x, point.y);
          setDrag(current => current?.key === key ? { ...current, target } : current);
        }
      }
      frame = requestAnimationFrame(() => scroll(container, area, key));
    }
    frame = requestAnimationFrame(() => scroll(main, root, pointerKey));
    return () => cancelAnimationFrame(frame);
  }, [pointerKey]);

  function handleKeys(event: KeyboardEvent<HTMLButtonElement>, item: NavigationLink) {
    if (event.key === "Escape" && drag) {
      event.preventDefault();
      cancel();
      return;
    }
    if (drag?.mode === "pointer") return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      if (drag) return finish(item, drag.target);
      const index = items.filter(link => link.side === item.side).indexOf(item);
      setDrag({ key: item.key, mode: "keyboard", target: { side: item.side, index } });
      return;
    }
    if (!drag?.target || drag.key !== item.key) return;
    if (event.key === "Tab") return cancel();
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const side = event.key === "ArrowLeft" ? "left" : event.key === "ArrowRight" ? "right" : drag.target.side;
    const last = items.filter(link => link.side === side && link.key !== item.key).length;
    let index = drag.target.index;
    if (event.key === "ArrowUp") index--;
    if (event.key === "ArrowDown") index++;
    if (event.key === "Home") index = 0;
    if (event.key === "End") index = last;
    setDrag({ ...drag, target: { side, index: Math.max(0, Math.min(index, last)) } });
  }

  function handle(item: NavigationLink) {
    return {
      "data-nav-handle": item.key,
      "aria-pressed": drag?.key === item.key,
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => handleKeys(event, item),
      onBlur: () => { if (drag?.key === item.key && drag.mode === "keyboard") cancel(); },
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        setDrag({ key: item.key, mode: "pointer", target: null });
      },
      onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
        if (pointer.current?.id !== event.pointerId || !board.current) return;
        pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        const target = slotAt(board.current, item.key, event.clientX, event.clientY);
        setDrag(current => current && current.target?.side === target?.side && current.target?.index === target?.index
          ? current : { key: item.key, mode: "pointer", target });
      },
      onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
        if (pointer.current?.id !== event.pointerId || !board.current) return;
        finish(item, slotAt(board.current, item.key, event.clientX, event.clientY));
      },
      onLostPointerCapture: (event: PointerEvent<HTMLButtonElement>) => {
        if (pointer.current?.id === event.pointerId) cancel();
      },
    };
  }

  const instructions = moving && drag
    ? `Moving ${moving.label || "link"}${drag.target ? ` to ${drag.target.side}, position ${drag.target.index + 1}` : ""}.`
    : announcement;
  return { board, drag, handle, instructions };
}
