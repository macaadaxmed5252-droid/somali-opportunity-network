import { useEffect, useRef } from "react";

/**
 * Turns an element towards the pointer: sets --tilt-x and --tilt-y (-1 … 1) on it, which CSS
 * uses for a 3D rotation (.stack-3d in styles/effects.css). Nothing happens for touch screens,
 * for visitors who ask for reduced motion, or where the browser lacks matchMedia (tests).
 * One animation frame per pointer move, at most.
 */
export function usePointerTilt() {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    const media = typeof window !== "undefined" && window.matchMedia;
    if (!element || !media) return undefined;
    if (!media("(hover: hover) and (pointer: fine)").matches) return undefined;
    if (media("(prefers-reduced-motion: reduce)").matches) return undefined;
    const area = element.closest("[data-tilt-area]") || element;
    let frame = 0;
    const set = (x, y) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        element.style.setProperty("--tilt-x", x.toFixed(3));
        element.style.setProperty("--tilt-y", y.toFixed(3));
      });
    };
    const move = (event) => {
      const box = area.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 2 - 1;
      const y = ((event.clientY - box.top) / box.height) * 2 - 1;
      set(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
    };
    const leave = () => set(0, 0);
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
    };
  }, []);
  return ref;
}
