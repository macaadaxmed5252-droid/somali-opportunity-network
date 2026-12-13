import { useEffect } from "react";

// Adds <meta name="robots" content="noindex"> while the page is shown, for pages search
// engines should skip: the not-found page (a static host answers unknown paths with 200,
// a "soft 404") and internal reference pages.
export function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.append(meta);
    return () => meta.remove();
  }, []);
}
