import { useEffect } from "react";
import { SITE_NAME } from "../config/site.js";

// Sets the browser tab title for the current page: "<page> · Somali Opportunity Network".
// An effect (not a hoisted <title>) because index.html already has a <title>, and the browser
// would keep showing the first one.
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  }, [title]);
}
