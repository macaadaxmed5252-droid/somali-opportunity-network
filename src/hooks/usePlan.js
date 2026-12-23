import { useEffect, useState, useSyncExternalStore } from "react";
import { loadPlanModule, peekPlanModule } from "../services/planClient.js";

const noSubscribe = () => () => {};
const noSnapshot = () => null;

/**
 * Connects a component to the visitor's application plan (document ticks, T19).
 *
 * Returns { status, done, api, retry }:
 *   status: "loading" | "ready" | "error" (importing the plan module).
 *   done: { [opportunityId]: [document names ticked] }.
 *   api: the module: planStore (setDone, clear), buildPlan, deadlineStatus. null while loading.
 */
export function usePlan() {
  const [api, setApi] = useState(peekPlanModule);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (api) return undefined;
    let active = true;
    loadPlanModule().then(
      (module) => active && setApi(() => module),
      () => active && setError(true),
    );
    return () => {
      active = false;
    };
  }, [api, attempt]);

  const store = api?.planStore;
  const snapshot = useSyncExternalStore(
    store ? store.subscribe : noSubscribe,
    store ? store.getSnapshot : noSnapshot,
  );

  return {
    status: error ? "error" : api ? "ready" : "loading",
    done: snapshot?.done ?? {},
    api,
    retry: () => {
      setError(false);
      setAttempt((n) => n + 1);
    },
  };
}
