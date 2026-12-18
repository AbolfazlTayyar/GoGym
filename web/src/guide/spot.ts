import { useLayoutEffect, useState } from "react";

// The ring around the lit element.
const ring = 5;
const minRadius = 12;
// A full-width target keeps its ring on the screen.
const edge = 4;

export type Spot = { top: number; left: number; width: number; height: number; radius: number };

export function measure(el: Element): Spot {
  const box = el.getBoundingClientRect();
  const top = Math.max(edge, box.top - ring);
  const left = Math.max(edge, box.left - ring);
  return {
    top,
    left,
    width: Math.min(window.innerWidth - edge, box.right + ring) - left,
    height: Math.min(window.innerHeight - edge, box.bottom + ring) - top,
    radius: Math.max(minRadius, (parseFloat(getComputedStyle(el).borderRadius) || 0) + ring),
  };
}

// Runs find every frame, since the target moves while its screen lays out, scrolls or turns.
// find has to be stable between renders.
export function useFrame<T>(find: () => T): T | null {
  const [found, setFound] = useState<T | null>(null);
  useLayoutEffect(() => {
    let frame = 0;
    const follow = () => {
      const next = find();
      setFound((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [find]);
  return found;
}
