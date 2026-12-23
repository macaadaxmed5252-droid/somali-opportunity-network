#!/usr/bin/env node
// Browser test of the routing foundation, in headless Chrome (DevTools protocol).
//
//   node scripts/check-routes.mjs <base-url>
//
// Serve the production build with a history fallback first, like the production host:
//   npx vite preview --port 4173 --strictPort      → node scripts/check-routes.mjs http://localhost:4173
//
// Checks:
//   1. Direct load (= refresh) of every route: HTTP 200, expected <h1>, tab title, active nav link.
//   2. Unknown routes render the not-found page inside the layout.
//   3. In-app navigation through the header: no full reload, URL and <h1> change, focus moves to <h1>.
//   4. Browser back/forward, and reload on a deep route.
//   5. Mobile: the menu closes after choosing a link.
//   6. A page whose code fails to download shows the route error page (chunk request blocked).
//   7. No console errors, warnings or failed requests (except the deliberate block in 6).

import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = (process.argv[2] || "").replace(/\/$/, "");
if (!base) {
  console.error("Usage: node scripts/check-routes.mjs <base-url>");
  process.exit(2);
}
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9800 + Math.floor(Math.random() * 150);
const SITE = "Somali Opportunity Network";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ROUTES = [
  { path: "/", h1: "Discover Opportunities. Unlock Potential.", title: SITE, nav: null },
  { path: "/opportunities", h1: "Opportunities", title: `Opportunities · ${SITE}`, nav: "/opportunities" },
  {
    path: "/opportunities/example-scholarship",
    h1: "Opportunity not found",
    title: `Opportunity not found · ${SITE}`,
    nav: "/opportunities",
  },
  {
    path: "/assistant",
    h1: "Opportunity assistant",
    title: `Opportunity assistant · ${SITE}`,
    nav: "/assistant",
  },
  { path: "/saved", h1: "Saved opportunities", title: `Saved opportunities · ${SITE}`, nav: "/saved" },
  { path: "/how-it-works", h1: "How it works", title: `How it works · ${SITE}`, nav: "/how-it-works" },
  { path: "/about", h1: "About", title: `About · ${SITE}`, nav: "/about" },
  { path: "/privacy", h1: "Privacy policy", title: `Privacy policy · ${SITE}`, nav: null },
  { path: "/terms", h1: "Terms of service", title: `Terms of service · ${SITE}`, nav: null },
  {
    path: "/design-system",
    h1: "Discover Opportunities. Connect Agents. Unlock Potential.",
    title: `Design system · ${SITE}`,
    nav: null,
  },
  { path: "/does-not-exist", h1: "Page not found", title: `Page not found · ${SITE}`, nav: null },
  { path: "/opportunities/a/b", h1: "Page not found", title: `Page not found · ${SITE}`, nav: null },
];

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${mkdtempSync(join(tmpdir(), "routes-"))}`,
    "--no-first-run",
    "about:blank",
  ],
  { stdio: "ignore" },
);
let target;
for (let i = 0; i < 60 && !target; i++) {
  try {
    target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page");
  } catch {
    await sleep(200);
  }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));

let seq = 0;
const pending = new Map();
const listeners = new Set();
let problems = [];
let expectNoise = false;
const results = [];
ws.addEventListener("message", (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) return (pending.get(msg.id)(msg), pending.delete(msg.id));
  for (const l of listeners) l(msg);
  if (expectNoise) return;
  if (msg.method === "Runtime.exceptionThrown")
    problems.push(`exception: ${msg.params.exceptionDetails.exception?.description}`);
  if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(msg.params.type))
    problems.push(
      `console.${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`,
    );
  if (msg.method === "Log.entryAdded" && ["error", "warning"].includes(msg.params.entry.level))
    problems.push(`log.${msg.params.entry.level}: ${msg.params.entry.text}`);
  if (msg.method === "Network.loadingFailed" && !msg.params.canceled)
    problems.push(`request failed: ${msg.params.errorText}`);
  if (msg.method === "Network.responseReceived" && msg.params.response.status >= 400)
    problems.push(`HTTP ${msg.params.response.status} ${msg.params.response.url}`);
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, (m) =>
      m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result),
    );
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || "evaluate failed");
  return r.result.value;
};
const waitFor = async (expression, timeout = 8000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await evaluate(expression)) return true;
    await sleep(50);
  }
  return false;
};
const h1 = () => evaluate(`document.querySelector("main h1")?.textContent.trim() || null`);
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const load = async (url) => {
  let status = null;
  const onResponse = (m) => {
    if (m.method === "Network.responseReceived" && m.params.type === "Document")
      status = m.params.response.status;
  };
  listeners.add(onResponse);
  const loaded = new Promise((r) => {
    const l = (m) => m.method === "Page.loadEventFired" && (listeners.delete(l), r());
    listeners.add(l);
  });
  await send("Page.navigate", { url });
  await loaded;
  listeners.delete(onResponse);
  await waitFor(`!!document.querySelector("main h1")`);
  return status;
};

await send("Page.enable");
await send("Runtime.enable");
await send("Log.enable");
await send("Network.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: 1280,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
});

console.log(`Base: ${base}\n\n1–2. Direct load of each route (same as a browser refresh)`);
for (const r of ROUTES) {
  const status = await load(base + r.path);
  await waitFor(`document.title === ${JSON.stringify(r.title)}`, 2000);
  const got =
    await evaluate(`({ h1: document.querySelector("main h1")?.textContent.trim(), title: document.title,
    current: [...document.querySelectorAll('header nav[aria-label="Main"] a[aria-current="page"]')].map(a => a.getAttribute("href")),
    header: !!document.querySelector("header"), footer: !!document.querySelector("footer"), h1count: document.querySelectorAll("h1").length })`);
  const navOk = r.nav
    ? got.current.length > 0 && got.current.every((h) => h === r.nav)
    : got.current.length === 0;
  check(
    `GET ${r.path}`,
    status === 200 &&
      got.h1 === r.h1 &&
      got.title === r.title &&
      navOk &&
      got.header &&
      got.footer &&
      got.h1count === 1,
    `HTTP ${status}, h1 "${got.h1}", title "${got.title}", active nav ${JSON.stringify([...new Set(got.current)])}`,
  );
}

console.log("\n3. In-app navigation through the header");
await load(base + "/");
await evaluate("window.__noReload = true");
for (const r of ROUTES.filter((x) => x.nav && !x.path.includes("example"))) {
  await evaluate(
    `document.querySelector('header nav[aria-label="Main"].hidden, header nav[aria-label="Main"]:not(.hidden)') && [...document.querySelectorAll('header nav[aria-label="Main"] a')].find(a => a.getAttribute("href") === ${JSON.stringify(r.path)} && a.checkVisibility()).click()`,
  );
  await waitFor(
    `location.pathname === ${JSON.stringify(r.path)} && document.querySelector("main h1")?.textContent.trim() === ${JSON.stringify(r.h1)}`,
  );
  await sleep(100);
  const got = await evaluate(
    `({ path: location.pathname, h1: document.querySelector("main h1")?.textContent.trim(), same: window.__noReload === true, focus: document.activeElement?.tagName.toLowerCase() })`,
  );
  check(
    `click "${r.h1}" → ${r.path}`,
    got.path === r.path && got.h1 === r.h1 && got.same && got.focus === "h1",
    `no reload: ${got.same}, focus on <${got.focus}>`,
  );
}
await evaluate(`document.querySelector('header a[href="/"]').click()`);
await waitFor(`location.pathname === "/"`);
check(
  "logo link → /",
  (await evaluate("location.pathname")) === "/" && (await evaluate("window.__noReload === true")),
);

console.log("\n4. History and reload");
await evaluate("history.back()");
await waitFor(`location.pathname === "/about"`);
check("back → /about", (await h1()) === "About");
await evaluate("history.forward()");
await waitFor(`location.pathname === "/"`);
check("forward → /", (await evaluate("location.pathname")) === "/");
await evaluate(
  `[...document.querySelectorAll("a")].find(a => a.getAttribute("href") === "/how-it-works" && a.checkVisibility()).click()`,
);
await waitFor(`location.pathname === "/how-it-works"`);
const reloaded = new Promise((r) => {
  const l = (m) => m.method === "Page.loadEventFired" && (listeners.delete(l), r());
  listeners.add(l);
});
await send("Page.reload");
await reloaded;
await waitFor(`!!document.querySelector("main h1")`);
check(
  "reload on /how-it-works",
  (await h1()) === "How it works" && !(await evaluate("window.__noReload === true")),
  "fresh document, same page",
);

console.log("\n5. Mobile menu");
await send("Emulation.setDeviceMetricsOverride", {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
});
await load(base + "/");
// The menu button is the one that controls the header's <nav> (the account menu also has
// aria-expanded, and comes first).
const MENU_BUTTON = `[...document.querySelectorAll("header button[aria-expanded]")].find(b => document.getElementById(b.getAttribute("aria-controls"))?.tagName === "NAV")`;
await evaluate(`${MENU_BUTTON}.click()`);
await sleep(150);
const opened = await evaluate(`${MENU_BUTTON}.getAttribute("aria-expanded")`);
await evaluate(
  `[...document.querySelectorAll('header nav a')].find(a => a.getAttribute("href") === "/saved" && a.checkVisibility()).click()`,
);
await waitFor(`location.pathname === "/saved"`);
await sleep(150);
const afterNav = await evaluate(
  `({ expanded: ${MENU_BUTTON}.getAttribute("aria-expanded"), h1: document.querySelector("main h1")?.textContent.trim() })`,
);
check(
  "menu opens, navigates, closes",
  opened === "true" && afterNav.expanded === "false" && afterNav.h1 === "Saved opportunities",
  `opened=${opened}, after=${afterNav.expanded}`,
);
await send("Emulation.setDeviceMetricsOverride", {
  width: 1280,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
});

console.log("\n6. Page code fails to download");
await load(base + "/");
expectNoise = true;
await send("Network.setBlockedURLs", { urls: ["*AboutPage*"] });
await evaluate(
  `[...document.querySelectorAll('header nav a')].find(a => a.getAttribute("href") === "/about" && a.checkVisibility()).click()`,
);
await waitFor(`document.querySelector("main h1")?.textContent.trim() === "This page could not load"`);
const err = await evaluate(
  `({ h1: document.querySelector("main h1")?.textContent.trim(), alert: document.querySelector('[role="alert"]')?.textContent, header: !!document.querySelector("header nav"), reload: [...document.querySelectorAll("button")].some(b => b.textContent.includes("Reload")) })`,
);
check(
  "blocked chunk → route error page inside layout",
  err.h1 === "This page could not load" && err.header && err.reload,
  `alert: "${err.alert}"`,
);
await send("Network.setBlockedURLs", { urls: [] });
await sleep(200);
expectNoise = false;

console.log("\n7. Console and network");
const noise = problems;
problems = [];
check("no console errors, warnings or failed requests", noise.length === 0, noise.slice(0, 5).join(" | "));

ws.close();
chrome.kill();
const failed = results.filter((r) => !r.ok);
console.log(
  failed.length
    ? `\nFAILED: ${failed.length} of ${results.length} checks`
    : `\nOK: all ${results.length} checks passed`,
);
process.exit(failed.length ? 1 : 0);
