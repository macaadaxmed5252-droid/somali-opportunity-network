import { useCallback, useEffect, useRef, useState } from "react";
import { loadAssistant } from "../services/assistantClient.js";

/**
 * Mounts the official runtime's assistant into the returned ref's element, and follows its
 * execution state (public/site.js). The runtime boots once per page load; leaving the page
 * detaches the assistant and keeps its chat for the next visit.
 *
 * Returns { ref, state, limits, stop }. state.phase is one of: idle, loading, needs_key,
 * ready, running, done, failed, stopped, boot_failed, load_failed.
 */
export function useAssistant() {
  const ref = useRef(null);
  const mount = useRef(null);
  const [state, setState] = useState({ phase: "loading" });
  const [limits, setLimits] = useState(null);

  useEffect(() => {
    const container = ref.current;
    let active = true;
    let unsubscribe = null;
    loadAssistant().then(
      (module) => {
        if (!active) return;
        const { AssistantMount, TURN_LIMITS } = module;
        mount.current = AssistantMount;
        setLimits(TURN_LIMITS);
        unsubscribe = AssistantMount.subscribe(setState);
        setState(AssistantMount.getState());
        AssistantMount.attach(container);
      },
      (error) => {
        if (active) setState({ phase: "load_failed", error: String(error?.message || error) });
      },
    );
    return () => {
      active = false;
      unsubscribe?.();
      mount.current?.detach(container);
    };
  }, []);

  const stop = useCallback(() => mount.current?.stop() ?? false, []);
  return { ref, state, limits, stop };
}
