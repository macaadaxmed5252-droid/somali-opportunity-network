import { useSyncExternalStore } from "react";
import { clearRecent, getRecentIds, recordView, subscribeRecent } from "../services/recentViews.js";

/** The visitor's recently viewed opportunity ids, newest first, with record and clear. */
export function useRecentViews() {
  const ids = useSyncExternalStore(subscribeRecent, getRecentIds);
  return { ids, recordView, clearRecent };
}
