#!/usr/bin/env node
// Browser accessibility check for a served page, using headless Chrome (DevTools protocol)
// and axe-core (WCAG 2.0/2.1/2.2 A and AA rules + best practices).
//
//   node scripts/check-a11y.mjs <url> [--screenshots <dir>] [--with-profile] [--light] [--somali]
//
// --light stores the light theme choice first (son:theme:v1), so the light theme is checked.
// --somali stores the Somali language choice first (son:lang:v1, T20): longer labels, lang="so".
// --with-profile stores a sample readiness profile (T18) and recently viewed list in the page's
// browser storage first, so pages show their statuses and recent links.
//
// Needs Chrome or Edge. Set CHROME_PATH if it is not in the default Windows location.
// It checks, at desktop (1280 px) and mobile (390 px) widths:
//   - axe-core violations (page, and again with the dialog open)
//   - keyboard focus: every element reached with Tab shows an outline of 2px or more
//   - the dialog takes focus on open and gives it back on close
//   - the self-hosted fonts loaded
//   - no request leaves the page's origin (no third-party fonts or scripts)
//   - no console errors
// Exit 1 on any problem.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("--"));
const shotsDir = args.includes("--screenshots") ? args[args.indexOf("--screenshots") + 1] : null;
const withProfile = args.includes("--with-profile");
const light = args.includes("--light");
const somali = args.includes("--somali");
const SAMPLE_RECENT = ["chevening-scholarships", "harvard-cs50p"];
const SAMPLE_PROFILE = {
  education: "bachelor",
  workYears: 1,
  age: 26,
  languageTest: "ielts",
  languageScore: 6.5,
};
if (!url) {
  console.error(
    "Usage: node scripts/check-a11y.mjs <url> [--screenshots <dir>] [--with-profile] [--light] [--somali]",
  );
  process.exit(2);
}
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9400 + Math.floor(Math.random() * 400);
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${mkdtempSync(join(tmpdir(), "a11y-"))}`,
    "--no-first-run",
    "--hide-scrollbars",
    "--disable-extensions", // a clean browser, as in lib/cdp.mjs
    "about:blank",
  ],
  { stdio: "ignore" },
);

let page;
for (let i = 0; i < 60 && !page; i++) {
  try {
    page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page");
  } catch {
    await sleep(200);
  }
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));

let seq = 0;
const pending = new Map();
const listeners = [];
const problems = [];
const external = new Set();
const origin = new URL(url).origin;
ws.addEventListener("message", (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) return (pending.get(msg.id)(msg), pending.delete(msg.id));
  for (const l of listeners) l(msg);
  if (msg.method === "Runtime.exceptionThrown")
    problems.push(`exception: ${msg.params.exceptionDetails.exception?.description}`);
  if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error")
    problems.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`);
  if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error")
    problems.push(`log: ${msg.params.entry.text}`);
  if (msg.method === "Network.requestWillBeSent") {
    const u = msg.params.request.url;
    if (/^https?:/.test(u) && new URL(u).origin !== origin) external.add(u);
  }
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
const key = async (keyName, shift = false) => {
  const base = {
    key: keyName,
    code: keyName,
    windowsVirtualKeyCode: keyName === "Tab" ? 9 : keyName === "Escape" ? 27 : 13,
    modifiers: shift ? 8 : 0,
  };
  if (keyName === "Enter") base.text = "\r";
  await send("Input.dispatchKeyEvent", { type: "keyDown", ...base });
  await send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
};
const screenshot = async (name, fullPage) => {
  if (!shotsDir) return;
  mkdirSync(shotsDir, { recursive: true });
  const params = { format: "png", captureBeyondViewport: fullPage };
  if (fullPage) {
    const { cssContentSize } = await send("Page.getLayoutMetrics");
    params.clip = { x: 0, y: 0, width: cssContentSize.width, height: cssContentSize.height, scale: 1 };
  }
  const { data } = await send("Page.captureScreenshot", params);
  writeFileSync(join(shotsDir, name), Buffer.from(data, "base64"));
  console.log(`  screenshot: ${join(shotsDir, name)}`);
};
const load = async () => {
  const loaded = new Promise((r) => listeners.push((m) => m.method === "Page.loadEventFired" && r()));
  await send("Page.navigate", { url });
  await loaded;
  // Pages load their data after the document: wait until no loading status is left, then
  // for the fonts that content uses.
  for (let i = 0; i < 100; i++) {
    const busy = await evaluate(
      `[...document.querySelectorAll('[role="status"]')].some(el => /^(Loading|Starting)/.test(el.textContent.trim()))`,
    );
    if (!busy) break;
    await sleep(50);
  }
  await sleep(100);
  await evaluate("document.fonts.ready.then(() => true)");
  await sleep(300);
};
const runAxe = async (label) => {
  const result = await evaluate(`(async () => {
    if (!window.axe) { ${axeSource}; }
    const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa","best-practice"] } });
    return { passes: r.passes.length, incomplete: r.incomplete.map(v => v.id),
      violations: r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map(n => n.target.join(" ")) })) };
  })()`);
  console.log(
    `  axe (${label}): ${result.passes} rules passed, ${result.violations.length} violations, incomplete: ${result.incomplete.join(", ") || "none"}`,
  );
  for (const v of result.violations)
    problems.push(`axe ${label}: ${v.id} (${v.impact}) ${v.help} → ${v.nodes.join(" | ")}`);
};
const checkFocus = async (label, maxTabs) => {
  await evaluate("document.activeElement?.blur(); window.scrollTo(0,0); true");
  let checked = 0;
  for (let i = 0; i < maxTabs; i++) {
    await key("Tab");
    const info = await evaluate(`(() => {
      const el = document.activeElement; if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      return { tag: el.tagName.toLowerCase(), text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40),
        outline: s.outlineStyle, width: parseFloat(s.outlineWidth), visible: el.checkVisibility ? el.checkVisibility() : true };
    })()`);
    if (!info) break;
    checked++;
    if (info.visible && (info.outline === "none" || info.width < 2))
      problems.push(
        `focus ${label}: <${info.tag}> "${info.text}" has no visible focus outline (${info.outline} ${info.width}px)`,
      );
  }
  console.log(`  keyboard (${label}): ${checked} focus stops checked`);
};

await send("Page.enable");
if (withProfile)
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `try { localStorage.setItem("son:profile:v1", ${JSON.stringify(JSON.stringify(SAMPLE_PROFILE))}); localStorage.setItem("son:recent:v1", ${JSON.stringify(JSON.stringify(SAMPLE_RECENT))}); } catch {}`,
  });
if (light)
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `try { localStorage.setItem("son:theme:v1", "light"); } catch {}`,
  });
if (somali)
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `try { localStorage.setItem("son:lang:v1", "so"); } catch {}`,
  });
await send("Runtime.enable");
await send("Log.enable");
await send("Network.enable");

console.log(`Checking ${url}${light ? " (light theme)" : ""}${somali ? " (Somali)" : ""}`);
console.log("Desktop 1280 px");
await send("Emulation.setDeviceMetricsOverride", {
  width: 1280,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
});
await load();
const fonts = await evaluate(`[
  ["IBM Plex Sans Variable", document.fonts.check('16px "IBM Plex Sans Variable"')],
  ["Source Serif 4 Variable", document.fonts.check('600 24px "Source Serif 4 Variable"')],
  // Plex Mono is self-hosted in two weights (index.css); a page may use only one of them.
  ["IBM Plex Mono", document.fonts.check('16px "IBM Plex Mono"') || document.fonts.check('500 16px "IBM Plex Mono"')],
]`);
const usedFamilies = await evaluate(
  `[...document.fonts].filter(f => f.status === "loaded").map(f => f.family.replace(/"/g, ""))`,
);
// Browsers download a font only when the page uses it, so require only the families in use.
const inUse = await evaluate(`(() => {
  const stacks = new Set([...document.querySelectorAll("body *")].map((el) => getComputedStyle(el).fontFamily.split(",")[0].replace(/"/g, "").trim()));
  return [...stacks];
})()`);
for (const [family, ok] of fonts) {
  const used = inUse.includes(family);
  const loaded = ok && usedFamilies.includes(family);
  console.log(`  font ${family}: ${!used ? "not used on this page" : loaded ? "loaded" : "NOT loaded"}`);
  if (used && !loaded) problems.push(`font in use but not loaded: ${family}`);
}
await runAxe("desktop");
await checkFocus("desktop", 40);
const slug = new URL(url).pathname.replace(/^\/|\/$/g, "").replace(/\//g, "-") || "home";
await screenshot(`${slug}-desktop.png`, true);

// The dialog test runs only where the page has the demo dialog (the design-system page).
const hasDialog = await evaluate(
  `[...document.querySelectorAll("button")].some(b => b.textContent.includes("Open confirmation dialog"))`,
);
if (hasDialog) {
  console.log("Dialog");
  await evaluate(
    `[...document.querySelectorAll("button")].find(b => b.textContent.includes("Open confirmation dialog")).focus(); true`,
  );
  await key("Enter");
  await sleep(300);
  const dialogState = await evaluate(
    `({ open: !!document.querySelector("dialog[open]"), focus: document.activeElement?.tagName.toLowerCase(), focusText: document.activeElement?.textContent })`,
  );
  console.log(`  open: ${dialogState.open}, focus on <${dialogState.focus}> "${dialogState.focusText}"`);
  if (!dialogState.open || dialogState.focus !== "h2")
    problems.push("dialog did not open with focus on its heading");
  await runAxe("dialog open");
  await send("Page.captureScreenshot", { format: "png" }).then(({ data }) => {
    if (shotsDir) writeFileSync(join(shotsDir, `${slug}-dialog.png`), Buffer.from(data, "base64"));
  });
  if (shotsDir) console.log(`  screenshot: ${join(shotsDir, `${slug}-dialog.png`)}`);
  await key("Escape");
  await sleep(200);
  const afterClose = await evaluate(
    `({ open: !!document.querySelector("dialog[open]"), focusText: document.activeElement?.textContent })`,
  );
  console.log(`  after Escape: open=${afterClose.open}, focus returned to "${afterClose.focusText}"`);
  if (afterClose.open || !afterClose.focusText?.includes("Open confirmation dialog"))
    problems.push("dialog did not close or return focus");
}

console.log("Mobile 390 px");
await send("Emulation.setDeviceMetricsOverride", {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
});
await load();
await runAxe("mobile");
const overflow = await evaluate(
  "document.documentElement.scrollWidth - document.documentElement.clientWidth",
);
console.log(`  horizontal overflow: ${overflow}px`);
if (overflow > 0) problems.push(`mobile: page is ${overflow}px wider than the viewport`);
await screenshot(`${slug}-mobile.png`, true);
// The menu button is the one that controls the header's <nav> (the account menu also has
// aria-expanded, and comes first).
const MENU_BUTTON = `[...document.querySelectorAll('header button[aria-expanded]')].find(b => document.getElementById(b.getAttribute('aria-controls'))?.tagName === 'NAV')`;
await evaluate(`${MENU_BUTTON}.click(); true`);
await sleep(200);
const menu = await evaluate(
  `({ expanded: ${MENU_BUTTON}.getAttribute("aria-expanded"), visibleLinks: [...document.querySelectorAll('header nav a')].filter(a => a.checkVisibility()).length })`,
);
console.log(`  mobile menu: aria-expanded=${menu.expanded}, visible links=${menu.visibleLinks}`);
if (menu.expanded !== "true" || menu.visibleLinks === 0) problems.push("mobile menu did not open");
await runAxe("mobile menu open");
await send("Emulation.setDeviceMetricsOverride", {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
});
await screenshot(`${slug}-mobile-menu.png`, false);

console.log(`External requests: ${external.size ? [...external].join(", ") : "none"}`);
if (external.size) problems.push(`requests left the origin: ${[...external].join(", ")}`);

ws.close();
chrome.kill();
if (problems.length) {
  console.error(`\nFAILED: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("\nOK: no accessibility problems found by these checks.");
