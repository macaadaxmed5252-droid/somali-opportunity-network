import { useEffect, useRef } from "react";
import { useLocation } from "react-router";

// After an in-app navigation, moves keyboard and screen-reader focus to the new page's <h1>
// (or <main>), so the change is announced and Tab starts from the top of the new content.
// Skips the first render: on a fresh page load the browser handles focus itself.
export function useRouteFocus(mainRef) {
  const { pathname } = useLocation();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const main = mainRef.current;
    if (!main) return;
    const target = main.querySelector("h1") || main;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }, [pathname, mainRef]);
}
