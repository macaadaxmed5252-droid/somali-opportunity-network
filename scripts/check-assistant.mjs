#!/usr/bin/env node
// Browser tests of the assistant (T9): the official runtime booted by public/site.js in the
// React assistant page, with its own LLM client, runner, settings and chat, in headless
// Chrome. The model is a local OpenAI-compatible router (scripts/lib/mock-router.mjs) that
// can show faults on demand; with --live, the same page also runs against a real provider.
//
//   npx vite preview --port 4173 --strictPort
//   node scripts/check-assistant.mjs http://localhost:4173            # mock router only
//   node scripts/check-assistant.mjs http://localhost:4173 --live     # plus a real provider
//
// --live reads LLM_API_KEY (and LLM_BASE_URL, LLM_MODEL) from the environment or from the
// git-ignored .env.local, and puts it in the browser's BYOK store, as the settings panel
// does. The key is never printed; the checks below prove it never reaches logs, the page
// text, URLs or any host but the router.

import { existsSync } from "node:fs";
import { launch, reporter, sleep } from "./lib/cdp.mjs";
import { serveDemo } from "./lib/demo-router.mjs";
import { startMockRouter } from "./lib/mock-router.mjs";

const base = (process.argv[2] || "").replace(/\/$/, "");
const live = process.argv.includes("--live");
if (!base) {
  console.error("Usage: node scripts/check-assistant.mjs <base-url> [--live]");
  process.exit(2);
}
const TEST_KEY = "test-key-not-a-secret";
const router = await startMockRouter();
const page = await launch();
await page.allowLocalNetwork(base);
const { check, section, finish } = reporter();
const { evaluate, waitFor, goto } = page;
const J = JSON.stringify;

// Everything the page logs, and every request with its Authorization header's presence.
const consoleText = [];
const sent = [];
page.on((msg) => {
  if (msg.method === "Runtime.consoleAPICalled")
    consoleText.push(msg.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
  if (msg.method === "Log.entryAdded") consoleText.push(msg.params.entry.text);
  if (msg.method === "Network.requestWillBeSent") {
    const headers = msg.params.request.headers || {};
    const auth = Object.entries(headers).find(([k]) => k.toLowerCase() === "authorization")?.[1] || "";
    sent.push({ url: msg.params.request.url, auth });
  }
});
page.quiet = true; // the runtime logs expected 404s for a router's agent-manifest.json

const phase = () =>
  evaluate(`document.querySelector('[data-testid="assistant-status"]')?.dataset.phase || ""`);
const lastBot = () =>
  evaluate(
    `(() => { const b = [...document.querySelectorAll("#ns-msgs .ns-msg.bot")]; return b.at(-1)?.innerText || ""; })()`,
  );

/** Saves one BYOK setup, as the settings panel's Save and start does, and reloads. */
async function useSetup({ router: url, model, key }) {
  await evaluate(`(() => {
    sessionStorage.clear();
    const now = new Date().toISOString();
    localStorage.setItem("nsweb-byok-profiles-v1", JSON.stringify({ version: 1, selectedId: "t", updatedAt: now,
      profiles: [{ id: "t", name: "Test", key: ${J(key)}, model: ${J(model)}, router: ${J(url)}, runner: false, updatedAt: now }] }));
  })()`);
  await goto(`${base}/assistant`);
  await waitFor(`!!document.querySelector("#ns-msgs")`, 15000);
  await waitFor(
    `["ready","needs_key","boot_failed"].includes(document.querySelector('[data-testid="assistant-status"]')?.dataset.phase)`,
    15000,
  );
}

/** Sends a message through the runtime's own chat input and waits for the turn to end. */
async function ask(text, { until = ["done", "failed", "stopped"], timeout = 60000 } = {}) {
  // Count finished turns, so the state left by an earlier question is never read as this one's.
  const ended = `window.__nsweb.trace.events.filter((e) => e.kind === "run" && e.phase === "end").length`;
  const before = await evaluate(ended);
  await evaluate(`(() => { const i = document.querySelector("#ns-input"); i.value = ${J(text)};
    document.querySelector("#ns-send").click(); })()`);
  const over = until.includes("done") ? `${ended} > ${before} && ` : "";
  await waitFor(
    `${over}${J(until)}.includes(document.querySelector('[data-testid="assistant-status"]')?.dataset.phase)`,
    timeout,
  );
  await sleep(150); // the runtime writes an error into the chat just after the turn ends
  return { phase: await phase(), answer: await lastBot() };
}

/** The trace of the last turn: agents started and tool results, from the runtime. */
const traceOfLastTurn = () =>
  evaluate(`(() => {
    const ev = window.__nsweb.trace.events;
    const start = ev.map((e) => e.kind === "run" && e.phase === "start").lastIndexOf(true);
    const turn = ev.slice(start);
    return {
      agents: turn.filter((e) => e.kind === "agent" && e.phase === "start").map((e) => e.agent),
      tools: turn.filter((e) => e.kind === "tool_result").map((e) => ({ tool: e.tool, preview: e.preview })),
    };
  })()`);

try {
  // ------------------------------------------------------------------ missing key
  section("No key: demo mode");
  await goto(`${base}/assistant`);
  await evaluate(`localStorage.clear(); sessionStorage.clear()`);
  await goto(`${base}/assistant`);
  const mounted = await waitFor(`!!document.querySelector("#agent-app.ns-composed-app #ns-msgs")`, 15000);
  check("the official runtime mounts in the assistant page (chat, agents, settings slots)", mounted);
  const demo = await serveDemo(page);
  await waitFor(
    `document.querySelector('[data-testid="assistant-status"]')?.dataset.phase === "ready"`,
    10000,
  );
  const label = await evaluate(`({
    phase: document.querySelector('[data-testid="assistant-status"]').dataset.phase,
    demo: document.querySelector('[data-testid="assistant-demo"]')?.textContent || "",
    badge: document.querySelector(".ns-llmbadge").textContent,
    inUse: document.querySelector("#ns-in-use").textContent,
    greeting: document.querySelector("#ns-msgs .ns-msg.bot").textContent,
  })`);
  check("no key: the chat is ready in demo mode", label.phase === "ready", label.phase);
  check(
    "the page, the badge, the settings and the greeting say it is a script, not an AI model",
    [label.demo, label.badge, label.inUse, label.greeting].every((text) =>
      /not an AI model|no AI model/.test(text),
    ),
    J(label).slice(0, 300),
  );
  check(
    "the settings panel offers Connect with OpenRouter and Connect with Otari",
    await evaluate(
      `!!document.querySelector("#ns-connect-openrouter") && !!document.querySelector("#ns-connect-otari")`,
    ),
  );
  const demoAnswer = await ask("Koorsooyin Python ah oo bilaash ah");
  const demoTrace = await traceOfLastTurn();
  check(
    "demo: both agents run and the answer has real records, in Somali",
    demoAnswer.phase === "done" &&
      demoTrace.agents.join() === "opportunity_concierge,opportunity_researcher" &&
      demoTrace.tools.some((t) => t.tool === "website_filter_opportunities") &&
      /Waxaan site-kan ka helay 4[^]*CS50P/.test(demoAnswer.answer),
    demoAnswer.answer.slice(0, 160),
  );
  check(
    "demo: the badge still names no AI model after an answer",
    (await evaluate(`document.querySelector(".ns-llmbadge").textContent`)) ===
      "Demo mode: scripted, no AI model",
  );
  for (const [question, expected] of [
    ["What is the weather today?", /I can only help with scholarships/],
    ["Cimilada maanta waa sidee?", /Waxaan kaa caawin karaa oo keliya/],
    ["asdf qwerty", /did not understand/],
  ]) {
    const r = await ask(question);
    check(
      `demo: "${question}" gets a clear message`,
      r.phase === "done" && expected.test(r.answer),
      r.answer.slice(0, 120),
    );
  }
  check(
    "demo: no request carries a key, and the page refuses to send one",
    demo.requests.length > 4 &&
      demo.requests.every(
        (r) => !Object.keys(r.headers).some((h) => /^(authorization|x-api-key|cookie)$/i.test(h)),
      ) &&
      (await evaluate(`fetch("https://somali-opportunity-network.pages.dev/api/demo/v1/models",
        { headers: { Authorization: "Bearer x" } }).then(() => false, (e) => /Blocked: a key/.test(e.message))`)),
    `${demo.requests.length} requests`,
  );
  await demo.stop();
  const brokenDemo = await serveDemo(page, {
    answer: () => new Response("", { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }),
  });
  const demoDown = await ask("Free Python courses?");
  check(
    "demo unavailable: a clear message, and the page keeps working",
    demoDown.phase === "failed" && /demo could not answer just now/.test(demoDown.answer),
    demoDown.answer.slice(0, 160),
  );
  await brokenDemo.stop();

  // ------------------------------------------------------------------ success, delegation, tools
  section("Successful request, delegation and tool invocation (mock router)");
  await useSetup({ router: router.url("ok"), model: "mock-model", key: TEST_KEY });
  check("state: ready with a saved setup", (await phase()) === "ready", await phase());
  const shown = await evaluate(
    `[document.querySelector('[data-testid="assistant-router"]')?.textContent, document.querySelector('[data-testid="assistant-model"]')?.textContent]`,
  );
  check(
    "the page shows the active router host and model",
    shown[0] === new URL(router.url("ok")).host && shown[1] === "mock-model",
    J(shown),
  );
  const ok = await ask("Free Python courses available in Somalia.");
  check("state: answered", ok.phase === "done", ok.phase);
  check(
    "the answer carries the real records the researcher found",
    /CS50x/.test(ok.answer) && /freeCodeCamp/.test(ok.answer),
    ok.answer.slice(0, 160),
  );
  const okTrace = await traceOfLastTurn();
  check(
    "the concierge delegated to the researcher (runtime trace)",
    J(okTrace.agents) === J(["opportunity_concierge", "opportunity_researcher"]),
    J(okTrace.agents),
  );
  const filter = okTrace.tools.find((t) => t.tool === "website_filter_opportunities");
  check(
    "the researcher invoked the real website action, which succeeded",
    !!filter && /"status":"succeeded"/.test(filter.preview),
    filter?.preview.slice(0, 80),
  );
  const okCalls = router.log.filter((c) => c.mode === "ok");
  check(
    "two agents called the model: concierge then researcher",
    okCalls.length >= 3 &&
      okCalls[0].tools.includes("opportunity_researcher") &&
      okCalls[1].tools.includes("website_filter_opportunities"),
    J(okCalls.map((c) => c.tools.length)),
  );
  check(
    "the concierge is not offered the read tools (it must delegate)",
    !okCalls[0].tools.includes("website_filter_opportunities"),
  );
  check(
    "every model call carried the key to the router",
    okCalls.every((c) => c.authorized),
  );

  section("Chat survives navigation (one runtime per page load)");
  const engineId = await evaluate(
    `(window.__sonEngine ??= window.__nsweb.engine, window.__nsweb.engine === window.__sonEngine)`,
  );
  await evaluate(`document.querySelector('header a[href="/opportunities"]')?.click()`);
  await waitFor(`location.pathname === "/opportunities"`, 5000);
  await evaluate(`document.querySelector('header a[href="/assistant"]')?.click()`);
  await waitFor(`location.pathname === "/assistant" && !!document.querySelector("#ns-msgs")`, 5000);
  const kept = await evaluate(
    `[window.__nsweb.engine === window.__sonEngine, document.querySelectorAll("#ns-msgs .ns-msg.user").length,
      /CS50x/.test(document.querySelector("#ns-msgs").innerText)]`,
  );
  check(
    "leaving and returning keeps the same engine and the chat",
    engineId && kept[0] && kept[1] >= 1 && kept[2],
    J(kept),
  );

  // ------------------------------------------------------------------ tool execution failure
  section("Execution failure");
  await useSetup({ router: router.url("toolerror"), model: "mock-model", key: TEST_KEY });
  const te = await ask("Tell me about an opportunity.");
  const teTrace = await traceOfLastTurn();
  const bad = teTrace.tools.find((t) => t.tool === "website_get_opportunity_details");
  check(
    "a failing tool call is refused and reported to the agent, not run",
    !!bad && /Error|Invalid|not/i.test(bad.preview),
    bad?.preview.slice(0, 100),
  );
  check(
    "the turn still finishes with an answer",
    te.phase === "done" && /tool said/i.test(te.answer),
    te.answer.slice(0, 120),
  );
  await useSetup({ router: router.url("broken"), model: "mock-model", key: TEST_KEY });
  const br = await ask("Free Python courses?");
  check("a dropped model stream ends the turn as failed", br.phase === "failed", br.phase);
  check("the chat shows the failure", br.answer.startsWith("⚠️"), br.answer.slice(0, 120));

  // ------------------------------------------------------------------ provider errors
  section("Provider errors (visible, with what to do)");
  for (const [mode, phrase, label] of [
    ["401", /did not accept the key/, "invalid key (401)"],
    ["429", /has reached its limit/, "rate limit (429)"],
    ["503", /busy or unavailable/, "provider unavailable (503)"],
  ]) {
    await useSetup({ router: router.url(mode), model: "mock-model", key: TEST_KEY });
    const r = await ask("Free Python courses?");
    check(
      `${label}: state "Could not finish" and a clear message`,
      r.phase === "failed" && phrase.test(r.answer),
      r.answer.slice(0, 140),
    );
  }
  await useSetup({ router: router.url("402"), model: "mock-model", key: TEST_KEY });
  for (const [question, phrase] of [
    ["Free Python courses?", /has no credit left[^]*HTTP 402/],
    ["Koorsooyin Python ah oo bilaash ah?", /lacagi kuma harin[^]*HTTP 402/],
  ]) {
    const r = await ask(question);
    check(
      `no credit (402): the cause and what to do, in the question's language`,
      r.phase === "failed" && phrase.test(r.answer),
      r.answer.slice(0, 200),
    );
  }
  await useSetup({ router: router.url("flaky"), model: "mock-model", key: TEST_KEY });
  const flaky = await ask("Free Python courses?");
  check(
    "a busy provider (503) is tried again and the question is answered",
    flaky.phase === "done" && !flaky.answer.startsWith("⚠️") && flaky.answer.length > 20,
    flaky.answer.slice(0, 140),
  );
  // Google's address, answered by the local router: gemini-3.8-flash is busy or never answers,
  // the other models work. No request leaves this computer.
  for (const fault of ["busy", "silent"]) {
    await useSetup({
      router: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: "models/gemini-3.8-flash",
      key: TEST_KEY,
    });
    await evaluate(`(() => {
      const real = window.fetch;
      const faulty = (url, init) => {
        if (!String(url).startsWith("https://generativelanguage.googleapis.com/")) return real(url, init);
        const chosen = JSON.parse(init?.body || "{}").model === "models/gemini-3.8-flash";
        const mode = !chosen ? ${J(router.url("ok"))} : ${J(router.url(fault === "busy" ? "503" : "hang"))};
        return real(mode + "/chat/completions", init);
      };
      window.fetch = Object.assign(faulty, { watchesFirstReply: real.watchesFirstReply });
    })()`);
    const backup = await ask("Free Python courses?");
    const named = await evaluate(
      `document.querySelector('[data-testid="assistant-backup"]')?.textContent || ""`,
    );
    check(
      `a chosen Gemini model that is ${fault}: the backup model answers and the page names it`,
      backup.phase === "done" && !backup.answer.startsWith("⚠️") && named === "models/gemini-3.5-flash-lite",
      `${named}: ${backup.answer.slice(0, 120)}`,
    );
  }
  // The recorded example: labelled, complete, and its links readable once it is open.
  const recorded = await evaluate(`(async () => {
    const box = document.querySelector('[data-testid="recorded-run"]');
    box.open = true;
    const answer = box.querySelector('[data-testid="recorded-answer"]');
    for (let i = 0; i < 50 && !answer.querySelector("a"); i++) await new Promise((r) => setTimeout(r, 100));
    const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const light = (color) => {
      pixel.fillStyle = color;
      pixel.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...pixel.getImageData(0, 0, 1, 1).data]
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const links = [...answer.querySelectorAll("a")];
    const back = light(getComputedStyle(box).backgroundColor);
    const ratios = links.map((a) => {
      const text = light(getComputedStyle(a).color);
      return (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
    });
    const label = box.querySelector(".recorded-label").textContent;
    box.open = false;
    return { links: links.length, contrast: Math.min(...ratios), label };
  })()`);
  check(
    "the recorded example shows its answer with official links",
    recorded.links >= 3,
    `${recorded.links} links`,
  );
  check("its links are readable (4.5:1 or more)", recorded.contrast >= 4.5, recorded.contrast.toFixed(2));
  check(
    "it says when and with which model it was recorded",
    /20\d\d/.test(recorded.label),
    recorded.label.slice(0, 90),
  );

  // After Somali messages, an English question carries the rule to answer in English.
  await useSetup({ router: router.url("ok"), model: "test-model", key: TEST_KEY });
  await evaluate(`(() => {
    const real = window.fetch;
    window.__rules = [];
    const spy = (url, init) => {
      const system = typeof init?.body === "string" && JSON.parse(init.body).messages?.[0]?.content;
      const rule = /newest message is in (\\w+)/.exec(system || "");
      if (rule) window.__rules.push(rule[1]);
      return real(url, init);
    };
    window.fetch = Object.assign(spy, { watchesFirstReply: real.watchesFirstReply });
  })()`);
  await ask("Ma jiraan koorsooyin Python ah oo bilaash ah?");
  await ask("Compare three free courses for me");
  const rules = [...new Set(await evaluate("window.__rules"))];
  check("the answer's language follows the newest question", rules.join() === "Somali,English", rules.join());

  // A pasted Google key: the panel suggests the steadier model, and the visitor can change it.
  const suggested = await evaluate(`(() => {
    const key = document.querySelector("#ns-key"), model = document.querySelector("#ns-model");
    const type = (value) => { key.value = value; key.dispatchEvent(new Event("input", { bubbles: true })); };
    type("");
    model.value = "";
    type("AIza-test-not-a-secret");
    return model.value;
  })()`);
  check(
    "a Google key gets the steadier model suggested",
    suggested === "models/gemini-3.5-flash-lite",
    suggested,
  );
  await useSetup({ router: "http://127.0.0.1:9/v1", model: "mock-model", key: TEST_KEY });
  const down = await ask("Free Python courses?");
  check(
    "provider unreachable: a clear connection message",
    down.phase === "failed" && /could not be reached/.test(down.answer),
    down.answer.slice(0, 140),
  );

  // ------------------------------------------------------------------ cancellation
  section("Cancellation");
  await useSetup({ router: router.url("slow"), model: "mock-model", key: TEST_KEY });
  await evaluate(
    `(() => { const i = document.querySelector("#ns-input"); i.value = "Free Python courses?"; document.querySelector("#ns-send").click(); })()`,
  );
  const running = await waitFor(
    `document.querySelector('[data-testid="assistant-status"]')?.dataset.phase === "running" && !!document.querySelector('[data-testid="assistant-stop"]')`,
    10000,
  );
  check("state: working, with a Stop button", running);
  for (let i = 0; i < 50 && !router.log.at(-1)?.slowStarted; i++) await sleep(100);
  await sleep(500);
  await evaluate(`document.querySelector('[data-testid="assistant-stop"]').click()`);
  const stopped = await waitFor(
    `document.querySelector('[data-testid="assistant-status"]')?.dataset.phase === "stopped"`,
    5000,
  );
  check("Stop ends the turn within seconds: state Stopped", stopped, await phase());
  check(
    "the chat says it was stopped",
    /Stopped by you/.test(await lastBot()),
    (await lastBot()).slice(0, 100),
  );
  await sleep(300);
  check("the model request was cancelled (connection closed)", router.log.at(-1)?.closedByClient === true);
  check("the chat accepts a new message", await evaluate(`!document.querySelector("#ns-input").disabled`));

  // ------------------------------------------------------------------ step limit
  section("Bounded execution: an agent that never stops (spec §3.1)");
  await useSetup({ router: router.url("loop"), model: "mock-model", key: TEST_KEY });
  const loopStart = router.log.length;
  const loop = await ask("Free Python courses?", { timeout: 90000 });
  const loopCalls = router.log
    .slice(loopStart)
    .filter((c) => c.tools.includes("website_filter_opportunities"));
  check(
    "the runtime stops the researcher at max_steps (12 model calls)",
    loopCalls.length === 12,
    `${loopCalls.length} calls`,
  );
  check("the turn ends instead of running on", ["done", "failed"].includes(loop.phase), loop.phase);

  // ------------------------------------------------------------------ delete setup
  section("Delete setup (spec §4 Reference storage)");
  await useSetup({ router: router.url("ok"), model: "mock-model", key: TEST_KEY });
  const keyIn = `JSON.stringify({ local: Object.keys(localStorage).filter((k) => localStorage[k].includes(${J(TEST_KEY)})),
    session: Object.keys(sessionStorage).filter((k) => sessionStorage[k].includes(${J(TEST_KEY)})),
    cookie: decodeURIComponent(document.cookie).includes(${J(TEST_KEY)}) })`;
  check(
    "before: the saved setup holds the key in this browser",
    JSON.parse(await evaluate(keyIn)).local.length === 1,
  );
  await evaluate(`document.querySelector("#ns-delete-profile").click()`);
  const afterDelete = JSON.parse(await evaluate(keyIn));
  check(
    "Delete setup removes the key from localStorage, sessionStorage and the loopback cookie",
    afterDelete.local.length === 0 && afterDelete.session.length === 0 && !afterDelete.cookie,
    J(afterDelete),
  );
  await goto(`${base}/assistant`);
  await waitFor(`!!document.querySelector('[data-testid="assistant-demo"]')`, 15000);
  check(
    "after a reload the page is back in demo mode",
    await evaluate(`!!document.querySelector('[data-testid="assistant-demo"]')`),
  );

  // ------------------------------------------------------------------ key hygiene
  section("Key handling");
  const leaksConsole = consoleText.filter((t) => t.includes(TEST_KEY));
  check(
    "the key never appears in the browser console",
    leaksConsole.length === 0,
    `${leaksConsole.length} lines`,
  );
  check(
    "the key never appears in the page text",
    !(await evaluate(`document.body.innerText.includes(${J(TEST_KEY)})`)),
  );
  check("the key never appears in a URL", !sent.some((r) => r.url.includes(TEST_KEY)));
  // The routers these tests selected: the mock router and the unreachable one.
  const routerHosts = [new URL(router.url("ok")).host, "127.0.0.1:9"];
  const authElsewhere = sent.filter((r) => r.auth && !routerHosts.includes(new URL(r.url).host));
  check(
    "the key is sent only to the selected routers",
    authElsewhere.length === 0,
    J(authElsewhere.map((r) => r.url)),
  );

  // ------------------------------------------------------------------ content security policy
  section("Content-Security-Policy (spec §4 Threat boundary)");
  const csp = await evaluate(
    `document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || ""`,
  );
  check(
    "the built page has a CSP: own scripts only, with Trusted Types",
    /script-src 'self'(;|$)/.test(csp) && csp.includes("require-trusted-types-for 'script'"),
    csp.slice(0, 90),
  );
  const violations = consoleText.filter((t) =>
    /Content Security Policy|Trusted ?(HTML|Script|Type)/i.test(t),
  );
  check(
    "every turn above ran with no CSP or Trusted Types violation",
    violations.length === 0,
    J(violations.slice(0, 3)),
  );
  // Last: this probe makes one blocked HTML write on purpose.
  check(
    "Trusted Types is enforced in this page (the runtime's policy is the one in use)",
    await evaluate(
      `!!window.trustedTypes && (() => { try { document.createElement("div").innerHTML = "<b>x</b>"; return false; } catch { return true; } })()`,
    ),
  );

  // ------------------------------------------------------------------ a real provider
  if (live) {
    section("Real provider (--live)");
    const envFile = new URL("../.env.local", import.meta.url);
    if (!process.env.LLM_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
    const key = process.env.LLM_API_KEY || "";
    if (!key) {
      check("a real key is available (LLM_API_KEY or .env.local)", false, "Blocked: no key");
    } else {
      const liveRouter = process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1";
      const liveModel = process.env.LLM_MODEL || "openai/gpt-4o-mini";
      const sentBefore = sent.length;
      const consoleBefore = consoleText.length;
      await useSetup({ router: liveRouter, model: liveModel, key });
      const real = await ask("Free Python courses available in Somalia.", { timeout: 90000 });
      const realTrace = await traceOfLastTurn();
      check("real model: state answered", real.phase === "done", real.phase);
      check(
        "real model: the concierge delegated to the researcher",
        realTrace.agents.includes("opportunity_researcher"),
        J(realTrace.agents),
      );
      check(
        "real model: the researcher's website read succeeded",
        realTrace.tools.some((t) => t.tool.startsWith("website_") && /"status":"succeeded"/.test(t.preview)),
        J(realTrace.tools.map((t) => t.tool)),
      );
      check(
        "real model: the answer names the real Python records",
        /CS50|freeCodeCamp/i.test(real.answer),
        real.answer.slice(0, 160),
      );
      const host = new URL(liveRouter).host;
      check(
        "real model: the key went only to the router",
        !sent.slice(sentBefore).some((r) => r.auth && new URL(r.url).host !== host),
      );
      check(
        "real model: the key is not in the console",
        !consoleText.slice(consoleBefore).some((t) => t.includes(key)),
      );
      check(
        "real model: the key is not in the page text",
        !(await evaluate(`document.body.innerText.includes(${J(key)})`)),
      );
      await useSetup({
        router: liveRouter,
        model: liveModel,
        key: ["sk", "or", "v1", "0".repeat(64)].join("-"), // a well-formed key no account has
      });
      const invalid = await ask("Free Python courses?");
      check(
        "real provider, invalid key: a clear 'did not accept the key' message",
        invalid.phase === "failed" && /did not accept the key|refused/.test(invalid.answer),
        invalid.answer.slice(0, 140),
      );
    }
  }
} finally {
  await evaluate(`localStorage.clear(); sessionStorage.clear()`).catch(() => {});
  page.close();
  await router.close();
}
process.exit(finish());
