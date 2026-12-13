import { useEffect, useState, useSyncExternalStore } from "react";
import { loadStore, peekStore } from "../services/storeClient.js";

const noSubscribe = () => () => {};
const noSnapshot = () => null;

/**
 * Connects a component to the shared store.
 *
 * Returns { store, snapshot, status, error, retry }:
 *   status: "loading" | "ready" | "error". It covers both steps: importing the store module
 *   and downloading the records.
 *   snapshot: the store's immutable snapshot (records, saved ids, version), or null while
 *   the module loads. Components re-render only when the store commits a change.
 *
 * useSyncExternalStore subscribes on mount and calls the unsubscribe function on unmount
 * (or when the store object changes), so no listener outlives its component.
 */
export function useOpportunityStore() {
  const [store, setStore] = useState(peekStore);
  const [importError, setImportError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (store) {
      store.load(); // idempotent: concurrent and repeated calls share one download
      return undefined;
    }
    let active = true;
    loadStore().then(
      (loadedStore) => active && setStore(() => loadedStore),
      (error) => active && setImportError(error),
    );
    return () => {
      active = false;
    };
  }, [store, attempt]);

  const snapshot = useSyncExternalStore(
    store ? store.subscribe : noSubscribe,
    store ? store.getSnapshot : noSnapshot,
  );

  let status = "loading";
  if (importError) status = "error";
  else if (snapshot?.records.status === "ready") status = "ready";
  else if (snapshot?.records.status === "error") status = "error";

  const retry = () => {
    if (importError) {
      setImportError(null);
      setAttempt((n) => n + 1);
    } else {
      store?.load({ force: true });
    }
  };

  return {
    store,
    snapshot,
    status,
    error: importError ? "The page's data code did not download." : (snapshot?.records.error ?? null),
    retry,
  };
}
