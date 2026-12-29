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
// - Security guards from the T13 review (docs/SECURITY.md), all outside the official runtime:
//   Stop and key hiding cover every model client, the partner's too (SEC-14); a turn is
//   stopped after TURN_HARD_LIMIT_MS (SEC-05); each request to a partner site has a time limit
//   (core/network-guard.js, SEC-05); an answer left empty at the step limit gets a message
//   (SEC-06); a chat message is cut to MAX_MESSAGE_CHARS (SEC-09); the key is hidden in error
//   text and in the trace (core/redact.js, SEC-07).
// - A model call that finds the provider busy or silent moves to a backup model of the same
//   provider with the same key (core/model-retry.js). The page names the backup.
// - With no key, the runtime calls this site's own demo router (server/demo-model.js): a script,
//   not an AI model. The page says so wherever the runtime would name a model, and a request to
//   that router that carries a key is refused here, before it is sent.
// - A provider's refusal is told in plain words, in the visitor's language (provider-help.js).
//
// It never logs or forwards the visitor's key. It compares it, in memory only, with error
// text and trace events to hide it there. The runtime keeps the key in this browser and sends
// it only to the selected router (spec §4).

import { callWithRetry, newBudget, SUGGESTED_MODEL, watchFirstReply } from "./core/model-retry.js";
import { guardFetch } from "./core/network-guard.js";
import { PARTNER_SITES } from "./core/partner-sites.js";
import { explainProviderError, isFinal } from "./core/provider-help.js";
import { redactDeep, redactText } from "./core/redact.js";
import { replyLanguage, withReplyLanguage } from "./core/reply-language.js";

/** The runtime engine's per-turn limits, from runtime/engine.js (runTurn). Shown on the page. */
export const TURN_LIMITS = Object.freeze({ seconds: 90, agentCalls: 24, stepsPerAgent: 12 });

/** The words the page shows for each agent. */
const AGENT_LABELS = {
  opportunity_concierge: "Opportunity Concierge",
  opportunity_researcher: "Opportunity Researcher",
};

/** How the front agent's instructions start (somali_opportunity_network.hocon). */
const FRONT_AGENT = "You are the assistant on the Somali Opportunity Network website";

const STOP_MESSAGE = "Stopped by you. Nothing more runs for this request.";

/** The most characters of one chat message (SEC-09). */
export const MAX_MESSAGE_CHARS = 2000;

/**
 * A turn still running after this long is stopped. The runtime's 90-second deadline only
 * stops new work; this also ends a model call or a partner load that never answers.
 */
export const TURN_HARD_LIMIT_MS = 120000;

const TIMEOUT_MESSAGE =
  "Stopped: no answer within 2 minutes. Nothing more runs for this request. Please try again, or ask a narrower question.";

/** Shown when the runtime ends a turn at the step limit with no answer (SEC-06). */
export const EMPTY_ANSWER =
  "I could not finish this request within my step limit, so I have no answer to show. Please ask a narrower question.";

export class AssistantMount {
  /** The first chat message once the visitor has an AI provider set up. */
  static GREETING =
    "Hello! Ask me about scholarships, free courses, technology programs or programming resources. I search this site's verified records, tell you what is known about eligibility for applicants from Somalia, compare options and can save one to your list.";

  /** The same in demo mode, with no key. */
  static DEMO_GREETING =
    "Demo mode, no key needed: a script, not an AI model, answers common questions here from this site's verified records. Ask in English or Somali, for example: Free Python courses for beginners. For questions in your own words, connect an AI provider in ⚙ AI model settings.";

  static DEMO_LABEL = "Demo mode: scripted, no AI model";

  /** This site has no irreversible actions, so the runtime's own dialog is never replaced. */
  static DIALOGS = {};

  static element = null;
  static engine = null;
  static trace = null;
  static booting = null;
  static listeners = new Set();
  static state = { phase: "idle" };
  static turn = null; // { controller, runSpan, timer, budget }
  static demoRouter = ""; // the site's own router in the manifest, when it has one
  static language = null; // the language of the newest message, or null when unclear
  static backup = null; // the backup model that answered in the last question, or null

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
    AssistantMount.guardNetwork();
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot(element, {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.trace = booted.trace;
      const router = booted.engine.top?.manifest?.llm_router;
      AssistantMount.demoRouter = router?.publisher_funded === true ? router.base_url : "";
      AssistantMount.guardTrace(booted.trace);
      AssistantMount.watchTrace(booted.trace);
      AssistantMount.guardTurns(booted.engine);
      AssistantMount.capInput(element);
      AssistantMount.suggestModel(element);
      AssistantMount.markForChecks(element);
      AssistantMount.focusableLog(element);
      AssistantMount.labelDemo(element);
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
    if (first)
      first.textContent = AssistantMount.isDemo() ? AssistantMount.DEMO_GREETING : AssistantMount.GREETING;
  }

  /** True when the chat runs on this site's demo script, because no key is set. */
  static isDemo() {
    return Boolean(AssistantMount.engine?.publisherFundedLLM);
  }

  /**
   * The runtime calls a site's own router "paid for by this site" and names a real model. This
   * one is a script, so say that instead, also when the runtime writes its label again.
   */
  static labelDemo(element) {
    if (!AssistantMount.isDemo()) return;
    const set = (node, text) => {
      if (node && node.textContent !== text) node.textContent = text;
    };
    const badge = element.querySelector(".ns-llmbadge");
    const inUse = element.querySelector("#ns-in-use");
    const label = () => {
      if (!badge?.classList.contains("error")) {
        set(badge, AssistantMount.DEMO_LABEL);
        if (badge && badge.title !== AssistantMount.DEMO_LABEL) badge.title = AssistantMount.DEMO_LABEL;
      }
      set(inUse, `In use: ${AssistantMount.DEMO_LABEL.toLowerCase().replace(" ai ", " AI ")}, no key needed`);
    };
    label();
    const watcher = new MutationObserver(label);
    for (const node of [badge, inUse])
      if (node) watcher.observe(node, { childList: true, characterData: true, subtree: true });
  }

  /**
   * The router and model in use, for display. Only the host of the router is given, and
   * never the key.
   */
  static setup() {
    const engine = AssistantMount.engine;
    if (!engine?.top) return null;
    if (AssistantMount.isDemo()) return { demo: true, router: "", model: "", backup: null, keySaved: false };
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
      backup: AssistantMount.backup,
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
        const timer = setTimeout(() => AssistantMount.stop(TIMEOUT_MESSAGE), TURN_HARD_LIMIT_MS);
        AssistantMount.turn = {
          controller: new AbortController(),
          runSpan: ev.id,
          timer,
          budget: newBudget(),
        };
        AssistantMount.backup = null;
        AssistantMount.update({ phase: "running", step: "Planning your request" });
        return;
      }
      const turn = AssistantMount.turn;
      if (!turn) return;
      if (ev.kind === "run" && ev.phase === "end" && ev.id === turn.runSpan) {
        const stopped = turn.controller.signal.aborted;
        clearTimeout(turn.timer);
        AssistantMount.turn = null;
        if (stopped) AssistantMount.update({ phase: "stopped" });
        else if (ev.status === "error") AssistantMount.update({ phase: "failed", error: ev.error || "" });
        else {
          if (!String(ev.answerPreview || "").trim()) AssistantMount.fillEmptyAnswer();
          AssistantMount.update({ phase: "done" });
        }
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

  // ---------------------------------------------------------------- stop and guards

  /**
   * Guard every turn: cap the message (SEC-09) and make sure the model calls are guarded.
   * The client check runs at each turn, because the runtime creates clients as it goes.
   */
  static guardTurns(engine) {
    const original = engine.streamTurn.bind(engine);
    engine.streamTurn = (userText, ...rest) => {
      AssistantMount.guardModelCalls(engine);
      const text = typeof userText === "string" ? userText.slice(0, MAX_MESSAGE_CHARS) : userText;
      AssistantMount.language = replyLanguage(text);
      return original(text, ...rest);
    };
    AssistantMount.guardModelCalls(engine);
  }

  /**
   * Guard the runtime's model client class, so that every client gets it: this site's and
   * each partner network's, which the runtime creates on its own (engine.js _compile). Each
   * call also gets the running turn's stop signal; the runtime passes `signal` to fetch
   * (runtime/llm.js), so Stop ends the call and every later call of that turn. An error is
   * passed on with the key hidden in its text (SEC-07). A call the provider refused for a
   * passing reason, or left waiting, is tried again (core/model-retry.js).
   */
  static guardModelCalls(engine) {
    const llm = engine.top?.llm;
    const proto = llm && Object.getPrototypeOf(llm);
    if (!proto || typeof proto.chat !== "function" || proto.chat.sonGuard) return;
    const chat = proto.chat;
    const guarded = async function (request) {
      const turn = AssistantMount.turn;
      const stop = turn?.controller.signal;
      const budget = turn?.budget ?? newBudget();
      let next = request;
      // No credit, or a refused key: the next call would fail too. Without this, the front agent
      // is told of the researcher's failure and answers around it, hiding the cause.
      if (turn?.refused) throw turn.refused;
      if (stop) {
        stop.throwIfAborted();
        next = { ...request, signal: request?.signal ? AbortSignal.any([request.signal, stop]) : stop };
      }
      const system = next?.messages?.[0]?.content;
      if (typeof system === "string" && system.trimStart().startsWith(FRONT_AGENT))
        next = { ...next, messages: withReplyLanguage(next.messages, AssistantMount.language) };
      try {
        const result = await callWithRetry({
          call: (model, signal) => chat.call(this, { ...next, model, signal }),
          model: next.model,
          baseUrl: this.baseUrl,
          budget,
          signal: next.signal,
          onRetry: ({ backup }) => AssistantMount.showRetry(turn, backup),
        });
        if (turn && turn === AssistantMount.turn) AssistantMount.backup = budget.backup;
        return result;
      } catch (error) {
        const demo = this.baseUrl === AssistantMount.demoRouter;
        let host = "";
        try {
          host = demo ? "" : new URL(this.baseUrl).host;
        } catch {
          // Not a full URL: the message goes without a host.
        }
        const language = AssistantMount.language;
        const clear = AssistantMount.hideKey(
          explainProviderError(error, { language, host, demo }),
          this?.apiKey,
        );
        if (turn && isFinal(clear)) turn.refused = clear;
        throw clear;
      }
    };
    guarded.sonGuard = true;
    proto.chat = guarded;
  }

  /** Say that the provider is busy and the call is being tried again. */
  static showRetry(turn, backup) {
    if (!turn || turn !== AssistantMount.turn || AssistantMount.state.phase !== "running") return;
    const step = backup
      ? `The AI model is busy. Trying the backup model ${backup.replace(/^models\//, "")}`
      : "The AI model is busy. Trying again";
    AssistantMount.update({ ...AssistantMount.state, step });
  }

  /** The values to hide: the saved key, when there is one. Never logged or sent. */
  static secrets(...more) {
    const engine = AssistantMount.engine;
    return [engine?.byokKey, engine?.top?.llm?.apiKey, ...more].filter(
      (value) => typeof value === "string" && value !== "demo",
    );
  }

  /** Hide the key in an error's text. Read-only fields are left as they are. */
  static hideKey(error, key) {
    const secrets = AssistantMount.secrets(key);
    if (typeof error === "string") return redactText(error, secrets);
    if (error && typeof error === "object") {
      for (const field of ["message", "body", "stack"]) {
        if (typeof error[field] !== "string") continue;
        try {
          error[field] = redactText(error[field], secrets);
        } catch {
          // A read-only message, such as a DOMException's: it holds no provider text.
        }
      }
    }
    return error;
  }

  /**
   * Hide the key in everything the trace records: the trace panel shows it and it can be
   * exported. fail() goes through end(), so it is covered too.
   */
  static guardTrace(trace) {
    if (!trace || trace.sonGuard) return;
    for (const method of ["start", "update", "end", "note"]) {
      const original = trace[method].bind(trace);
      trace[method] = (first, fields = {}) => original(first, redactDeep(fields, AssistantMount.secrets()));
    }
    for (let i = 0; i < trace.events.length; i++)
      trace.events[i] = redactDeep(trace.events[i], AssistantMount.secrets());
    trace.sonGuard = true;
  }

  /**
   * Give each request to a partner site a time limit and the running turn's stop signal
   * (core/network-guard.js). Other requests are passed on unchanged.
   */
  static guardNetwork() {
    if (globalThis.fetch?.sonGuard) return;
    const send = globalThis.fetch.bind(globalThis);
    // The runtime sends no key to the demo router. This makes sure of it, whatever changes.
    const keyless = (input, init) => {
      const url = new URL(typeof input === "string" ? input : (input?.url ?? input), location.href);
      if (/^\/api\/demo\//.test(url.pathname)) {
        const headers = new Headers(init?.headers ?? input?.headers);
        if (["authorization", "x-api-key", "x-goog-api-key"].some((name) => headers.has(name)))
          return Promise.reject(new Error("Blocked: a key is never sent to this site."));
        return send(input, { ...init, credentials: "omit" });
      }
      return send(input, init);
    };
    const guarded = guardFetch(keyless, {
      origins: PARTNER_SITES.map((partner) => partner.origin),
      stopSignal: () => AssistantMount.turn?.controller.signal,
    });
    globalThis.fetch = watchFirstReply(guarded);
    globalThis.fetch.sonGuard = true;
  }

  /** Cap what the visitor can type in one message (SEC-09). */
  /**
   * The chat's message list scrolls, so keyboard users must be able to reach it to scroll
   * (WCAG 2.1.1). Make it focusable and name it.
   */
  static focusableLog(element) {
    const log = element.querySelector("#ns-msgs");
    if (!log) return;
    log.tabIndex = 0;
    if (!log.hasAttribute("role")) log.setAttribute("role", "region");
    if (!log.hasAttribute("aria-label")) log.setAttribute("aria-label", "Chat messages");
  }

  /**
   * Name the chat's controls for the official conformance check (conformance/how_it_works.md,
   * "How the check finds the chat"), so it never has to guess between the chat and the site's
   * search box. The runtime draws these elements; only attributes are added.
   */
  static markForChecks(element) {
    const marks = { "#ns-key": "key", "#ns-apply": "key-save", "#ns-input": "input", "#ns-send": "send" };
    for (const [selector, mark] of Object.entries(marks)) {
      element.querySelector(selector)?.setAttribute("data-agent-check", mark);
    }
  }

  /**
   * When the settings panel fills in its own model for a recognized key or a provider button,
   * suggest a steadier one (core/model-retry.js, SUGGESTED_MODEL). It is in the Model box, so
   * the visitor sees it and can change it; a model the visitor typed is never replaced.
   */
  static suggestModel(element) {
    let before = "";
    const box = () => element.querySelector("#ns-model");
    const suggest = () => {
      const model = box();
      const better = model && model.value !== before && SUGGESTED_MODEL[model.value.trim()];
      if (better) model.value = better;
    };
    for (const type of ["input", "click"]) {
      const fromSetup = (event) => event.target.closest?.("#ns-key, .ns-key-providers");
      // The panel's own handler fills the box between these two.
      element.addEventListener(type, (event) => fromSetup(event) && (before = box()?.value ?? ""), true);
      element.addEventListener(type, (event) => fromSetup(event) && suggest());
    }
  }

  static capInput(element) {
    const input = element.querySelector("#ns-input");
    if (input) input.maxLength = MAX_MESSAGE_CHARS;
  }

  /**
   * The runtime ends a turn at the step limit with no text, and then draws nothing at all
   * (runtime/ui.js removes an empty answer) (SEC-06). Once the runtime has finished the turn,
   * add EMPTY_ANSWER when nothing follows the visitor's message: no answer, card or widget.
   */
  static fillEmptyAnswer(tries = 40) {
    const root = AssistantMount.element;
    const busy = root?.querySelector('.ns-inputbar[data-turn-active="true"]');
    if (busy && tries > 0) {
      setTimeout(() => AssistantMount.fillEmptyAnswer(tries - 1), 50);
      return;
    }
    const msgs = root?.querySelector("#ns-msgs");
    const lastUser = [...(msgs?.querySelectorAll(".ns-msg.user") || [])].at(-1);
    if (!lastUser) return;
    let next = lastUser.nextElementSibling;
    while (next?.classList.contains("ns-turn-status")) next = next.nextElementSibling;
    if (next) return;
    const note = document.createElement("div");
    note.className = "ns-msg bot";
    note.textContent = EMPTY_ANSWER;
    msgs.append(note);
  }

  /** Stop the running turn. Returns false when nothing is running. */
  static stop(message = STOP_MESSAGE) {
    const turn = AssistantMount.turn;
    if (!turn || turn.controller.signal.aborted) return false;
    turn.controller.abort(new DOMException(message, "AbortError"));
    AssistantMount.update({ ...AssistantMount.state, phase: "running", step: "Stopping" });
    return true;
  }
}
