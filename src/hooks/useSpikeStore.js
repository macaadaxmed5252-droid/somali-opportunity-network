import { useEffect, useState, useSyncExternalStore } from "react";
import { importPublicModule } from "../lib/publicModule.js";

const noopSubscribe = () => () => {};
const emptySnapshot = () => null;

// Loads the shared store from public/core/ (one instance for React, page scripts and the
// runtime's actions module) and subscribes React to it.
export function useSpikeStore() {
  const [store, setStore] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    importPublicModule("/core/spike-store.js")
      .then((module) => active && setStore(module.store))
      .catch((err) => active && setError(err));
    return () => {
      active = false;
    };
  }, []);

  const state = useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    store ? store.getState : emptySnapshot,
  );

  return { store, state, error };
}
