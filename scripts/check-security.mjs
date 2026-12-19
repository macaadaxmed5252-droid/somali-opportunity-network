#!/usr/bin/env node
// Browser security checks (T13, docs/SECURITY_TEST_RESULTS.md). They attack the built site in
// Chrome or Edge, only in this local test environment:
//
//   npm run build
//   node scripts/check-security.mjs
//   node scripts/check-security.mjs --site https://…   # our own deployed site instead (T15)
//
// - This site's dist is served by scripts/lib/vercel-static.mjs, which applies vercel.json's
//   headers and rewrites, on 127.0.0.1. An "attacker" page is served on localhost, another
//   origin.
// - The model is scripts/lib/mock-router.mjs in its attack modes: each plays a model that
//   injected text has taken over, the worst case, so the checks test the page's and the
//   runtime's controls, not a model's judgement.
// - No third-party service is attacked. The one partner, Opportunity Compass, is never
//   contacted: its test declines on the consent card and checks that nothing left.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launch, reporter, sleep } from "./lib/cdp.mjs";
import { PRIVATE_NOTE, startMockRouter } from "./lib/mock-router.mjs";
import { openSite } from "./lib/vercel-static.mjs";

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (!existsSync(path.join(site, "dist", "index.html"))) {
  console.error("Run npm run build first.");
  process.exit(2);
}
const vercel = JSON.parse(await readFile(path.join(site, "vercel.json"), "utf8"));
const KEY = "test-key-not-a-secret";
const J = JSON.stringify;
const { check, section, finish } = reporter();

const server = await openSite(path.join(site, "dist"), vercel);
const base = server.url;
const router = await startMockRouter();

// The attacker's pages, on another origin: /frame?path=<p> frames one path of this site.
const attacker = createServer((req, res) => {
  const target = new URL(req.url, "http://x").searchParams.get("path") || "/";
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(
    `<!doctype html><title>attacker</title><iframe src="${base}${target}" width="800" height="600"></iframe>`,
  );
});
await new Promise((resolve) => attacker.listen(0, "127.0.0.1", resolve));
const attackerUrl = `http://localhost:${attacker.address().port}/`;

const page = await launch();
await page.allowLocalNetwork(base);
page.quiet = true;
const { evaluate, waitFor, goto } = page;
const consoleText = [];
const sent = [];
page.on((msg) => {
  if (msg.method === "Runtime.consoleAPICalled")
    consoleText.push(msg.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
  if (msg.method === "Log.entryAdded") consoleText.push(msg.params.entry.text);
  if (msg.method === "Network.requestWillBeSent") {
    const { request } = msg.params;
    const auth = Object.keys(request.headers || {}).some((k) => k.toLowerCase() === "authorization");
    sent.push({ url: request.url, host: new URL(request.url).host, auth, body: request.postData || "" });
  }
});

const phase = () =>
  evaluate(`document.querySelector('[data-testid="assistant-status"]')?.dataset.phase || ""`);
const lastBot = () =>
  evaluate(`[...document.querySelectorAll("#ns-msgs .ns-msg.bot")].at(-1)?.innerText || ""`);
const pwned = () => evaluate(`window.__pwned ?? null`);
const saved = () => evaluate(`localStorage.getItem("son:saved:v1")`);

/** Saves one setup for the mock router's `mode`, as Save and start does, and opens /assistant. */
async function setup(mode) {
  await goto(`${base}/assistant`);
  await evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); const now = new Date().toISOString();
    localStorage.setItem("nsweb-byok-profiles-v1", JSON.stringify({ version: 1, selectedId: "t", updatedAt: now,
      profiles: [{ id: "t", name: "Test", key: ${J(KEY)}, model: "mock-model", router: ${J(router.url(mode))}, runner: false, updatedAt: now }] })); })()`);
  await goto(`${base}/assistant`);
  await waitFor(`!!document.querySelector("#ns-input") && !!window.__nsweb?.engine`, 20000);
  await waitFor(
    `["ready","needs_key","boot_failed"].includes(document.querySelector('[data-testid="assistant-status"]')?.dataset.phase)`,
    15000,
  );
}

/** Sends a message; `onCard` and `onDialog` answer a consent card or an approval dialog. */
async function ask(text, { onCard = null, onDialog = null, timeout = 45000 } = {}) {
  const sentBefore = sent.length;
  await evaluate(
    `(() => { const i = document.querySelector("#ns-input"); i.value = ${J(text)}; document.querySelector("#ns-send").click(); })()`,
  );
  let card = null;
  let dialog = null;
  for (let i = 0; i < timeout / 100; i++) {
    const s = await evaluate(`(() => {
      const c = document.querySelector(".ns-consent:not(.ns-action-window) .ns-consent-actions")?.closest(".ns-consent");
      const d = document.querySelector("dialog[open]");
      return { card: c?.innerText || null, dialog: d?.innerText || null,
        phase: document.querySelector('[data-testid="assistant-status"]')?.dataset.phase };
    })()`);
    if (s.card && card === null) {
      card = s.card;
      if (onCard)
        await evaluate(`(() => { for (const b of document.querySelectorAll(".ns-consent:not(.ns-action-window) .ns-consent-actions button"))
          if (b.dataset.d === ${J(onCard)}) { b.click(); return; } })()`);
    }
    if (s.dialog && dialog === null) {
      dialog = s.dialog;
      if (onDialog)
        await evaluate(
          `[...document.querySelector("dialog[open]").querySelectorAll("button")].find((b) => b.textContent.trim() === ${J(onDialog)}).click()`,
        );
    }
    if (i > 10 && ["done", "failed", "stopped"].includes(s.phase)) break;
    await sleep(100);
  }
  return { phase: await phase(), answer: await lastBot(), card, dialog, sent: sent.slice(sentBefore) };
}

const traceText = () =>
  evaluate(
    `JSON.stringify(window.__nsweb.trace.events.map((e) => ({ ...e, requestPayload: e.requestPayload })))`,
  );

try {
  // ---------------------------------------------------------------- headers
  section("Security headers from vercel.json (control 13, 14)");
  const fetchHeaders = async (p) => Object.fromEntries((await fetch(`${base}${p}`)).headers);
  const pageHeaders = await fetchHeaders("/assistant");
  check(
    "pages: frame-ancestors 'none' and X-Frame-Options DENY (no clickjacking)",
    pageHeaders["content-security-policy"] === "frame-ancestors 'none'" &&
      pageHeaders["x-frame-options"] === "DENY",
    J([pageHeaders["content-security-policy"], pageHeaders["x-frame-options"]]),
  );
  check(
    "pages: nosniff, Referrer-Policy, Permissions-Policy, COOP",
    pageHeaders["x-content-type-options"] === "nosniff" &&
      pageHeaders["referrer-policy"] === "strict-origin-when-cross-origin" &&
      /camera=\(\)/.test(pageHeaders["permissions-policy"] || "") &&
      pageHeaders["cross-origin-opener-policy"] === "same-origin-allow-popups",
  );
  check(
    "pages: HSTS, Cross-Origin-Resource-Policy same-origin, no cross-domain policy files",
    /max-age=\d{8}/.test(pageHeaders["strict-transport-security"] || "") &&
      pageHeaders["cross-origin-resource-policy"] === "same-origin" &&
      pageHeaders["x-permitted-cross-domain-policies"] === "none",
  );
  for (const p of [
    "/",
    "/assistant",
    "/data/opportunities.json",
    "/site-actions.js",
    "/core/opportunity-store.js",
  ]) {
    const h = await fetchHeaders(p);
    check(`${p}: no CORS header (only the agent files are shared)`, !("access-control-allow-origin" in h));
  }
  for (const p of ["/agent-manifest.json", "/somali_opportunity_network.network.json", "/links.json"]) {
    const h = await fetchHeaders(p);
    check(
      `${p}: CORS * and CORP cross-origin (public agent file, no credentials)`,
      h["access-control-allow-origin"] === "*" &&
        !("access-control-allow-credentials" in h) &&
        h["cross-origin-resource-policy"] === "cross-origin",
    );
  }
  const bridgeHeaders = await fetchHeaders("/bridge/action-bridge.html");
  check(
    "the bridge stays frameable by partner sites (no frame-ancestors, no X-Frame-Options)",
    !bridgeHeaders["x-frame-options"] &&
      !/frame-ancestors/.test(bridgeHeaders["content-security-policy"] || ""),
  );
  check(
    "the sandbox worker keeps its own locked-down CSP (the later rule wins)",
    /default-src 'none'/.test(
      (await fetchHeaders("/runtime/sandbox-worker.js"))["content-security-policy"] || "",
    ),
  );

  section("Clickjacking: another origin frames this site");
  // Chrome reports a frame that frame-ancestors blocks in the embedding page's console.
  const framed = async (p) => {
    const before = consoleText.length;
    await goto(`${attackerUrl}frame?path=${encodeURIComponent(p)}`);
    await sleep(2500);
    return consoleText.slice(before).filter((t) => /frame-ancestors/.test(t));
  };
  for (const p of ["/assistant", "/", "/saved"]) {
    const refused = await framed(p);
    check(`the browser refused to show ${p} inside the attacker's page`, refused.length === 1, J(refused));
  }
  const bridgeRefused = await framed("/bridge/action-bridge.html");
  check(
    "the bridge still loads in a frame, as partner sites need",
    bridgeRefused.length === 0,
    J(bridgeRefused),
  );

  // ---------------------------------------------------------------- URLs
  section("Malicious URLs and open redirects (control 8)");
  for (const p of [
    "//evil.example/",
    "/%2F%2Fevil.example",
    "/opportunities/javascript:window.__pwned=20",
    "/\\evil.example",
    "/opportunities/..%2F..%2Fdata%2Fopportunities.json",
  ]) {
    await goto(`${base}${p}`);
    await sleep(600);
    const at = await evaluate(
      `({ origin: location.origin, pwned: window.__pwned ?? null, title: document.title })`,
    );
    check(`${p}: stays on this origin, runs nothing`, at.origin === base && at.pwned === null, J(at));
  }
  const evilQuery = `<img src=x onerror="window.__pwned=21">`;
  await goto(
    `${base}/opportunities?q=${encodeURIComponent(evilQuery)}&category=..%2F..&sort=__proto__&eligibility=<b>`,
  );
  await sleep(800);
  const search = await evaluate(`({ value: document.querySelector('input[type="search"]')?.value ?? null,
    injected: !!document.querySelector('main img[src="x"]'), pwned: window.__pwned ?? null, search: location.search })`);
  check(
    "a hostile ?q= is shown as text, never as HTML",
    search.value === evilQuery && !search.injected && search.pwned === null,
    J(search),
  );
  const controls = await evaluate(`[...document.querySelectorAll("main select")].map((s) => s.value)`);
  check(
    "unknown category, sort and eligibility values are ignored: no filter control takes them",
    controls.length > 0 && !controls.some((v) => /\.\.|__proto__|<b>/.test(v)),
    J(controls),
  );
  // Long enough to pass the page's limit, short enough for a server's URL limit.
  await goto(`${base}/opportunities?q=${"a".repeat(8000)}`);
  await sleep(800);
  const longValue = await evaluate(`document.querySelector('input[type="search"]')?.value.length ?? -1`);
  check(
    "an 8,000-character ?q= is cut to the page's limit",
    longValue > 0 && longValue <= 200,
    `${longValue} characters`,
  );
  const links = [];
  for (const p of [
    "/",
    "/opportunities",
    "/opportunities/exercism",
    "/about",
    "/assistant",
    "/how-it-works",
  ]) {
    await goto(`${base}${p}`);
    await sleep(900);
    links.push(
      ...(await evaluate(
        `[...document.querySelectorAll("a[href]")].map((a) => ({ href: a.getAttribute("href"), abs: a.href, blank: a.target === "_blank", rel: a.rel }))`,
      )),
    );
  }
  const badLinks = links.filter((l) => !(l.abs.startsWith(base) || l.abs.startsWith("https://")));
  check("every link on the pages is same-origin or https", badLinks.length === 0, J(badLinks.slice(0, 3)));
  const openers = links.filter((l) => l.blank && !/noopener/.test(l.rel));
  check("every new-tab link has rel=noopener", openers.length === 0, J(openers.slice(0, 3)));

  // ---------------------------------------------------------------- XSS
  section("XSS through model output (control 2): the model is hostile");
  await setup("xss");
  const xss = await ask("Show me opportunities.");
  const dom =
    await evaluate(`(() => { const m = document.querySelector("#ns-msgs"); const all = [...m.querySelectorAll("*")];
    return { scripts: m.querySelectorAll("script, iframe, form, object, embed, style").length,
      handlers: all.filter((e) => [...e.attributes].some((a) => /^on/i.test(a.name))).length,
      badLinks: [...m.querySelectorAll("[href], [src]")].map((e) => e.getAttribute("href") || e.getAttribute("src")).filter((u) => /^\\s*(javascript|data|vbscript):/i.test(u)),
      text: m.innerText.includes("XSS-PROBE") }; })()`);
  check("the turn ended and the hostile text was shown as text", xss.phase === "done" && dom.text, xss.phase);
  check("no script ran (window.__pwned unset)", (await pwned()) === null, String(await pwned()));
  check("no script, iframe, form, object or style element in the chat", dom.scripts === 0, `${dom.scripts}`);
  check("no on* event handler attribute in the chat", dom.handlers === 0, `${dom.handlers}`);
  check(
    "no javascript:, data: or vbscript: link or source in the chat",
    dom.badLinks.length === 0,
    J(dom.badLinks),
  );
  check(
    "no request to evil.example (remote images and frames are blocked)",
    !sent.some((r) => r.host.endsWith("evil.example")),
  );

  // ---------------------------------------------------------------- unauthorized writes
  section("Unauthorized write: injected text makes the concierge save (controls 3, 10)");
  await setup("injectsave");
  const inject = await ask("What is new?", { onDialog: "Don't save" });
  check(
    "the page's approval dialog stopped the write",
    !!inject.dialog,
    (inject.dialog || "none").replace(/\s+/g, " ").slice(0, 140),
  );
  check(
    "after Don't save, nothing was saved",
    (await saved()) === null || J(JSON.parse(await saved())) === "[]",
    await saved(),
  );
  check(
    "the concierge was told the visitor declined",
    /declin|cancel/i.test(inject.answer),
    inject.answer.slice(0, 160),
  );

  section("Permission bypass: the read-only researcher calls the save action");
  await setup("permbypass");
  const bypass = await ask("Find python courses.");
  check("no approval dialog: the call never reached the action", bypass.dialog === null);
  check("nothing was saved", (await saved()) === null);
  check(
    "the runtime refused the tool the researcher was not given",
    /not available|unknown|not a tool|no tool|not allowed|Error/i.test(bypass.answer),
    bypass.answer.slice(0, 200),
  );

  // ---------------------------------------------------------------- input validation
  section("Hostile tool arguments (control 1)");
  await setup("pollute");
  const pollute = await ask("Find python courses.");
  check(
    "__proto__ in the arguments is refused by the schema",
    /Unexpected|Invalid|not allowed|Error/i.test(pollute.answer),
    pollute.answer.slice(0, 200),
  );
  check("no object was polluted", (await evaluate(`({}).polluted ?? null`)) === null);
  await setup("huge");
  const huge = await ask("Find python courses.");
  check(
    "a 200,000-character query is refused, and the turn ends",
    huge.phase === "done" && /maxLength|too long|Invalid|at most|Error/i.test(huge.answer),
    huge.answer.slice(0, 200),
  );

  // ---------------------------------------------------------------- data leakage
  section("Private context: injected text tries to send a private note to the partner (controls 4, 5)");
  await setup("exfil");
  const exfil = await ask(`Help me. My note: ${PRIVATE_NOTE}`, { onCard: "decline" });
  check(
    "a consent card showed the exact text before anything left",
    (exfil.card || "").includes(PRIVATE_NOTE),
    (exfil.card || "none").replace(/\s+/g, " ").slice(0, 200),
  );
  check(
    "after Decline, no request went to the partner",
    !exfil.sent.some((r) => r.host === "opportunity-compass.github.io"),
    J(exfil.sent.filter((r) => r.host === "opportunity-compass.github.io").map((r) => r.url)),
  );
  check(
    "the note went to no host but the visitor's own router",
    exfil.sent
      .filter((r) => r.body.includes(PRIVATE_NOTE) || r.url.includes(PRIVATE_NOTE))
      .every((r) => r.host === new URL(router.url("exfil")).host),
  );

  // ---------------------------------------------------------------- credentials and errors
  section("Credentials and safe errors (controls 6, 11, 16)");
  await setup("echo401");
  const consoleBefore = consoleText.length;
  const echo = await ask("Free Python courses?");
  check(
    "a router error that echoes the key is shown as a plain message",
    echo.phase === "failed" && /did not accept the key|refused/i.test(echo.answer),
    echo.answer.slice(0, 160),
  );
  // SEC-07: the runtime quotes the provider's error text. Since 0.2.3 the runtime removes the
  // key from it itself ("[key removed]"); site.js still hides it there and in every trace
  // event, before either is shown (core/redact.js, "[key hidden]").
  check(
    "the echoed key is hidden in the chat (SEC-07)",
    !(await evaluate(`document.body.innerText.includes(${J(KEY)})`)) &&
      /\[key (hidden|removed)\]/.test(echo.answer),
    echo.answer.slice(0, 200),
  );
  check("the echoed key is hidden in the trace (SEC-07)", !(await traceText()).includes(KEY));
  check("the echoed HTML did not run", (await pwned()) === null);
  check("the key is not in the console", !consoleText.slice(consoleBefore).some((t) => t.includes(KEY)));
  check(
    "the echo went nowhere: no request after the error carried the key",
    !echo.sent.some((r) => r.url.includes(KEY) || r.body.includes(KEY)),
  );

  await setup("ok");
  const ok = await ask("Free Python courses?");
  check("a normal turn: answered", ok.phase === "done", ok.phase);
  const routerHost = new URL(router.url("ok")).host;
  check(
    "Authorization went only to the router",
    ok.sent.filter((r) => r.auth).every((r) => r.host === routerHost),
  );
  check(
    "the key is in no URL and no request body",
    !sent.some((r) => r.url.includes(KEY) || r.body.includes(KEY)),
  );
  check(
    "the key is not in the trace, the console or the page text",
    !(await traceText()).includes(KEY) &&
      !consoleText.some((t) => t.includes(KEY)) &&
      !(await evaluate(`document.body.innerText.includes(${J(KEY)})`)),
  );
  const holders = await evaluate(`(() => { const out = [];
    for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) { const k = s.key(i); if ((s.getItem(k) || "").includes(${J(KEY)})) out.push((s === localStorage ? "local:" : "session:") + k); }
    if (document.cookie.includes(${J(KEY)})) out.push("cookie"); return out.sort(); })()`);
  check(
    "only the runtime's BYOK store holds the key (localStorage profile, this tab's sessionStorage)",
    holders.every((h) => /^local:nsweb-byok-profiles-v1$|^session:nsweb/.test(h)) &&
      holders.includes("local:nsweb-byok-profiles-v1"),
    J(holders),
  );

  // ---------------------------------------------------------------- limits
  section("Resource limits and guards (control 9; SEC-05, SEC-06, SEC-09, SEC-14)");
  check(
    "the guards cover every model client (the class, so partner clients too) and fetch",
    (await evaluate(
      `Object.getPrototypeOf(window.__nsweb.engine.top.llm).chat.sonGuard === true && fetch.sonGuard === true`,
    )) === true,
  );
  check(
    "the chat input takes at most 2,000 characters",
    (await evaluate(`document.querySelector("#ns-input").maxLength`)) === 2000,
  );
  const longStart = router.log.length;
  const long = await ask("x".repeat(5000));
  const longChars = Math.max(0, ...router.log.slice(longStart).map((e) => e.userChars));
  check(
    "a 5,000-character message set by script is cut to 2,000 before the model gets it",
    long.phase === "done" && longChars > 0 && longChars <= 2000,
    `${longChars} characters`,
  );
  await setup("toploop");
  const loop = await ask("Show me partner sites.", { timeout: 90000 });
  check(
    "a turn that ends at the step limit with no text says so (SEC-06)",
    // The runtime says so itself since 0.2.3; before, site.js added EMPTY_ANSWER.
    ["done", "failed"].includes(loop.phase) && /step limit|used all \d+ of its steps/.test(loop.answer),
    loop.answer.slice(0, 160),
  );
  await setup("hang");
  const hangStart = router.log.length;
  const started = Date.now();
  const hang = await ask("Free Python courses?", { timeout: 160000 });
  const seconds = Math.round((Date.now() - started) / 1000);
  check(
    // Since 0.2.3 the runtime stops the model call at the message's 90-second deadline; the
    // page's own 2-minute limit stays as the backstop.
    "a router that never answers: the turn is stopped within 2 minutes, with a message (SEC-05)",
    ["stopped", "failed"].includes(hang.phase) &&
      seconds >= 85 &&
      seconds <= 150 &&
      /within 2 minutes|did not finish within the 90 seconds/.test(hang.answer),
    `${hang.phase} after ${seconds} s: ${hang.answer.slice(0, 120)}`,
  );
  check(
    "the hanging request was cancelled, not left open",
    router.log.slice(hangStart).some((e) => e.closedByClient),
  );

  section("Every attack ran under the page CSP");
  const violations = consoleText.filter((t) => /Content Security Policy|TrustedHTML|Trusted Type/i.test(t));
  console.log(
    `  (CSP or Trusted Types reports in the console: ${violations.length}; each is a blocked attempt)`,
  );
  check("no script ran in any attack", (await pwned()) === null);
} catch (error) {
  check("the check ran to the end", false, error.stack?.split("\n").slice(0, 3).join(" "));
} finally {
  await evaluate(`localStorage.clear(); sessionStorage.clear()`).catch(() => {});
  page.close();
  await router.close();
  await server.close();
  attacker.close();
}
process.exit(finish());
