// Boots the official browser runtime (public/runtime/) for the Somali Opportunity Network
// assistant. Adapted from the agentify-website skill's templates/site.js: the same boot
// call, greeting and confirmation hand-off, for a single-page React site:
//
// - The runtime mounts once into a mount element this module owns. The React assistant page
//   attaches it to its container and detaches it when the visitor leaves, so the chat and
//   its history survive navigation and the runtime boots only once per page load.
// - It publishes the execution state (needs key, ready, running with the current agent and
//   tool, done, failed, stopped) from the runtime's own trace events, for the page to show.
// - It adds a Stop control: the runtime has no cancel for a running turn, so stop() aborts
//   the model calls of the current turn through the AbortSignal the runtime's LLM client
//   already accepts. Website reads already running finish; nothing is repeated.
//
// It never reads, logs or forwards the visitor's key. The runtime keeps it in this
// browser and sends it only to the selected router (spec §4).

/** The runtime engine's per-turn limits, from runtime/engine.js (runTurn). Shown on the page. */
export const TURN_LIMITS = Object.freeze({ seconds: 90, agentCalls: 24, stepsPerAgent: 12 });

/** The words the page shows for each agent. */
const AGENT_LABELS = {
  opportunity_concierge: "Opportunity Concierge",
  opportunity_researcher: "Opportunity Researcher",
};

const STOP_MESSAGE = "Stopped by you. Nothing more runs for this request.";

export class AssistantMount {
  /** The first chat message once the visitor has an AI provider set up. */
  static GREETING =
    "Hello! Ask me about scholarships, free courses, technology programs or programming resources. I search this site's verified records, tell you what is known about eligibility for applicants from Somalia, compare options and can save one to your list.";

  /** This site has no irreversible actions, so the runtime's own dialog is never replaced. */
  static DIALOGS = {};

  static element = null;
  static engine = null;
  static trace = null;
  static booting = null;
  static listeners = new Set();
  static state = { phase: "idle" };
  static turn = null; // { controller, runSpan }

  /**
   * Attach the assistant to a container on the page, booting the runtime the first time.
   *
   * :param container: The element to hold the assistant.
   * :return: A promise for the engine, or null when boot failed.
   */
  static attach(container) {
    const element = AssistantMount.mountElement();
    if (element.parentNode !== container) container.append(element);
    AssistantMount.booting ??= AssistantMount.start(element);
    return AssistantMount.booting;
  }

  /** Take the assistant off the page and keep it, with its chat, for the next attach. */
  static detach(container) {
    const element = AssistantMount.element;
    if (element && element.parentNode === container) element.remove();
  }

  /** The mount markup from templates/assistant-section.html, created once. */
  static mountElement() {
    if (AssistantMount.element) return AssistantMount.element;
    const element = document.createElement("div");
    element.id = "agent-app";
    for (const slot of ["header", "panels", "settings"]) {
      const child = document.createElement("div");
      if (slot === "panels") {
        child.className = "assistant-panels";
        for (const inner of ["chat", "agents"]) {
          const box = document.createElement("div");
          box.dataset.nsSlot = inner;
          child.append(box);
        }
      } else {
        child.dataset.nsSlot = slot;
      }
      element.append(child);
    }
    AssistantMount.element = element;
    return element;
  }

  /**
   * Boot the runtime in the mount element.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start(element) {
    AssistantMount.update({ phase: "loading" });
    const siteBase = new URL("./", import.meta.url).href;
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot(element, {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.trace = booted.trace;
      AssistantMount.watchTrace(booted.trace);
      AssistantMount.addStop(booted.engine);
      const needsKey = AssistantMount.needsKey(booted.engine);
      if (!needsKey) AssistantMount.greet();
      AssistantMount.update({ phase: needsKey ? "needs_key" : "ready" });
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      console.error("Assistant startup failed", error);
      AssistantMount.update({ phase: "boot_failed", error: String(error?.message || error) });
      return null;
    }
  }

  /**
   * Tell whether the chat needs the visitor's key before it can answer. The same test as
   * the runtime's "API key required" badge in runtime/ui.js.
   */
  static needsKey(engine) {
    return !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
  }

  /** Replace the runtime's general first chat message with GREETING. */
  static greet() {
    const first = AssistantMount.element?.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = AssistantMount.GREETING;
  }

  /**
   * The router and model in use, for display. Only the host of the router is given, and
   * never the key.
   */
  static setup() {
    const engine = AssistantMount.engine;
    if (!engine?.top) return null;
    const llm = engine.top.llm;
    let host;
    try {
      host = new URL(llm?.baseUrl || "").host;
    } catch {
      host = "";
    }
    const networkModel = engine.top.network?.config?.llm_config?.model_name || "";
    return {
      router: host,
      model: String(engine.modelOverride || "").trim() || networkModel,
      keySaved: !AssistantMount.needsKey(engine),
    };
  }

  // ---------------------------------------------------------------- execution state

  static subscribe(listener) {
    AssistantMount.listeners.add(listener);
    return () => AssistantMount.listeners.delete(listener);
  }

  static getState() {
    return AssistantMount.state;
  }

  static update(next) {
    AssistantMount.state = { ...next, setup: AssistantMount.setup() };
    for (const listener of AssistantMount.listeners) listener(AssistantMount.state);
  }

  /** Follow the runtime's trace: one "run" span per visitor message. */
  static watchTrace(trace) {
    trace.addEventListener("event", (event) => {
      const ev = event.detail;
      if (ev.kind === "run" && ev.phase === "start") {
        AssistantMount.turn = { controller: new AbortController(), runSpan: ev.id };
        AssistantMount.update({ phase: "running", step: "Planning your request" });
        return;
      }
      const turn = AssistantMount.turn;
      if (!turn) return;
      if (ev.kind === "run" && ev.phase === "end" && ev.id === turn.runSpan) {
        const stopped = turn.controller.signal.aborted;
        AssistantMount.turn = null;
        if (stopped) AssistantMount.update({ phase: "stopped" });
        else if (ev.status === "error") AssistantMount.update({ phase: "failed", error: ev.error || "" });
        else AssistantMount.update({ phase: "done" });
        return;
      }
      if (AssistantMount.state.phase !== "running") return;
      if (ev.kind === "agent" && ev.phase === "start") {
        const agent = AGENT_LABELS[ev.agent] || ev.agent;
        AssistantMount.update({ phase: "running", agent, step: `${agent} is working` });
      } else if (ev.kind === "model_call" && ev.phase === "start") {
        AssistantMount.update({
          ...AssistantMount.state,
          step: `${AssistantMount.state.agent || "The assistant"} is thinking`,
        });
      } else if (ev.kind === "tool_result" && ev.phase === "note") {
        const tool = String(ev.tool || "")
          .replace(/^website_/, "")
          .replace(/_/g, " ");
        AssistantMount.update({ ...AssistantMount.state, step: `Finished: ${tool}` });
      }
    });
  }

  // ---------------------------------------------------------------- stop

  /**
   * Give each model call of the running turn the turn's stop signal as well as its own.
   * The runtime passes `signal` to fetch (runtime/llm.js), so aborting it ends the call, and
   * every later model call of that turn ends at once. The client is checked at each turn,
   * because the runtime creates a new one when the settings change.
   */
  static addStop(engine) {
    const original = engine.streamTurn.bind(engine);
    engine.streamTurn = (...args) => {
      AssistantMount.wrapClient(engine.top?.llm);
      return original(...args);
    };
  }

  static wrapClient(llm) {
    if (!llm || llm.__sonStop) return;
    const chat = llm.chat.bind(llm);
    llm.chat = (request) => {
      const stop = AssistantMount.turn?.controller.signal;
      if (!stop) return chat(request);
      stop.throwIfAborted();
      const signal = request.signal ? AbortSignal.any([request.signal, stop]) : stop;
      return chat({ ...request, signal });
    };
    llm.__sonStop = true;
  }

  /** Stop the running turn. Returns false when nothing is running. */
  static stop() {
    const turn = AssistantMount.turn;
    if (!turn || turn.controller.signal.aborted) return false;
    turn.controller.abort(new DOMException(STOP_MESSAGE, "AbortError"));
    AssistantMount.update({ ...AssistantMount.state, phase: "running", step: "Stopping" });
    return true;
  }
}
