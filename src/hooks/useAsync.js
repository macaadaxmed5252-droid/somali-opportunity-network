import { useCallback, useEffect, useState } from "react";

/**
 * Runs an async loader and tracks it: { status: "loading" | "success" | "error", data, error, retry }.
 *
 * `deps` are the loader's inputs (strings, numbers, booleans); it re-runs when they change.
 * "loading" is derived (the last settled request is not the current one), so state is only set
 * when a request settles. While a new request runs, `data` keeps the previous result, so lists
 * can stay on screen. Results of outdated requests, or after unmount, are ignored.
 */
export function useAsync(loader, deps) {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${JSON.stringify(deps)}#${attempt}`;
  const [settled, setSettled] = useState({ key: null, status: "loading", data: undefined, error: undefined });

  useEffect(() => {
    let current = true;
    loader().then(
      (data) => current && setSettled({ key: requestKey, status: "success", data, error: undefined }),
      (error) => current && setSettled({ key: requestKey, status: "error", data: undefined, error }),
    );
    return () => {
      current = false;
    };
    // The loader is a new function every render; requestKey captures everything it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const loading = settled.key !== requestKey;
  return { status: loading ? "loading" : settled.status, data: settled.data, error: settled.error, retry };
}
