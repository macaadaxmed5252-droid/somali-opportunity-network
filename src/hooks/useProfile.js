import { useEffect, useState, useSyncExternalStore } from "react";
import { loadProfileModule, peekProfileModule } from "../services/profileClient.js";

const noSubscribe = () => () => {};
const noSnapshot = () => null;

/**
 * Connects a component to the visitor's readiness profile (kept in this browser only).
 *
 * Returns { status, profile, api, retry }:
 *   status: "loading" | "ready" | "error" (importing the profile module).
 *   profile: the saved profile, or null when none is saved.
 *   shared: true when it is kept only until this tab closes (a shared device).
 *   api: the module: profileStore (save, clear), evaluateReadiness, EDUCATION_LEVELS,
 *   LANGUAGE_TESTS. null while loading.
 */
export function useProfile() {
  const [api, setApi] = useState(peekProfileModule);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (api) return undefined;
    let active = true;
    loadProfileModule().then(
      (module) => active && setApi(() => module),
      () => active && setError(true),
    );
    return () => {
      active = false;
    };
  }, [api, attempt]);

  const store = api?.profileStore;
  const snapshot = useSyncExternalStore(
    store ? store.subscribe : noSubscribe,
    store ? store.getSnapshot : noSnapshot,
  );

  return {
    status: error ? "error" : api ? "ready" : "loading",
    profile: snapshot?.profile ?? null,
    shared: snapshot?.shared ?? false,
    api,
    retry: () => {
      setError(false);
      setAttempt((n) => n + 1);
    },
  };
}
