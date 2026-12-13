import { useSyncExternalStore } from "react";
import { savedStore } from "../services/savedService.js";

/** Saved opportunity ids (newest first), kept in this browser. */
export function useSavedIds() {
  return useSyncExternalStore(savedStore.subscribe, savedStore.getSnapshot);
}

export function useIsSaved(id) {
  return useSavedIds().includes(id);
}

export const saved = {
  toggle: (id) => (savedStore.has(id) ? savedStore.remove(id) : savedStore.save(id)),
  remove: (id) => savedStore.remove(id),
  clear: () => savedStore.clear(),
};
