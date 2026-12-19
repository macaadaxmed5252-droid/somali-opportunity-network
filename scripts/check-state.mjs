#!/usr/bin/env node
// Browser tests of the shared application state (T5): React and the OFFICIAL runtime use one
// store instance, in both directions; persistence across refresh; subscriptions released on
// unmount; changes from another browsing context; duplicate, missing and invalid input.
//
//   npx vite preview --port 4173 --strictPort   → node scripts/check-state.mjs http://localhost:4173
//
// The runtime half uses the runtime's own loader and registry, unchanged:
// runtime/action-transport.js loadActionModule() imports an actions module by URL and
// runtime/actions.js ActionRegistry.execute() runs its actions. The actions module is a test
// fixture served by the DevTools protocol (Fetch.fulfillRequest), so nothing test-only is
// deployed. Like the real site-actions.js will, it imports "/core/opportunity-store.js".

import { readFileSync } from "node:fs";
import { launch, reporter, sleep } from "./lib/cdp.mjs";

const base = (process.argv[2] || "").replace(/\/$/, "");
if (!base) {
  console.error("Usage: node scripts/check-state.mjs <base-url>");
  process.exit(2);
}
const page = await launch();
const { check, section, finish } = reporter();
const { evaluate, waitFor, goto } = page;
const J = JSON.stringify;
const A = "demo-python-beginners";
const B = "demo-cloud-bootcamp";

const DEMO_DATA = readFileSync(new URL("../tests/fixtures/demo-opportunities.json", import.meta.url), "utf8");
const FIXTURE_PATH = "/__state-test__/actions.js";
const FIXTURE = `
import { store } from "/core/opportunity-store.js";
const id = { type: "object", properties: { id: { type: "string", maxLength: 80 } }, required: ["id"], additionalProperties: false };
export function registerActions(actions) {
  actions.register({ name: "get_state", description: "Test: read the shared state.", effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }, execute: () => store.getState() });
  actions.register({ name: "save_opportunity", description: "Test: save.", effect: "write", inputSchema: id, execute: ({ id }) => store.save(id) });
  actions.register({ name: "remove_saved", description: "Test: remove.", effect: "write", inputSchema: id, execute: ({ id }) => store.remove(id) });
}`;

// The demonstration fixture stands in for the live data, so the ids below never change.
await page.serve({
  [FIXTURE_PATH]: { type: "text/javascript", body: FIXTURE },
  "/data/opportunities.json": { type: "application/json", body: DEMO_DATA },
});

// Boots the runtime's action layer in the page, exactly as the runtime does for a manifest
// whose actions.module is the fixture, and exposes a helper that runs one action.
const bootRuntime = () =>
  evaluate(`(async () => {
    const origin = location.origin;
    const { ActionRegistry } = await import(origin + "/runtime/actions.js");
    const { loadActionModule } = await import(origin + "/runtime/action-transport.js");
    const registry = new ActionRegistry();
    const scope = { base: origin + "/", network: "state_test" };
    await loadActionModule(registry, scope, { actions: { version: 1, module: ${J(FIXTURE_PATH)} } });
    window.__runAction = async (name, args = {}) => {
      const entry = [...registry.entries.values()].find((e) => e.name === name);
      const [receipt] = await registry.execute([{ entry, args }], async () => true, "check-state");
      return receipt;
    };
    return registry.catalog(scope).map((a) => a.name);
  })()`);
const runAction = (name, args) => evaluate(`window.__runAction(${J(name)}, ${J(args ?? {})})`);
// The page's own module instance, reached by the same URL the actions module uses.
const pageStore = (expr) =>
  evaluate(`import(location.origin + "/core/opportunity-store.js").then(({ store }) => ${expr})`);
const saveButton = (id) =>
  evaluate(`(() => { const a = document.querySelector('main article a[href="/opportunities/${id}"]');
    const b = a?.closest("article").querySelector("button[aria-pressed]"); return b ? b.getAttribute("aria-pressed") : null; })()`);
const ready = () =>
  waitFor(
    `document.querySelectorAll("main article").length > 0 && ![...document.querySelectorAll('[role="status"]')].some(e => /^Loading/.test(e.textContent.trim()))`,
  );

await page.viewport(1280, 900);
await goto(base + "/");
await evaluate("localStorage.clear()");

// ------------------------------------------------------------------ one instance
section("One store instance for React, page code and the official runtime");
await goto(base + "/opportunities");
await ready();
const catalog = await bootRuntime();
check(
  "official loadActionModule loaded the actions module",
  J(catalog) === J(["get_state", "save_opportunity", "remove_saved"]),
  catalog.join(", "),
);
const moduleRequests = await evaluate(
  `performance.getEntriesByType("resource").filter(e => e.name.includes("/core/opportunity-store.js")).map(e => new URL(e.name).pathname + new URL(e.name).search)`,
);
check(
  "the store module was downloaded once, at one URL without a query",
  moduleRequests.length === 1 && moduleRequests[0] === "/core/opportunity-store.js",
  J(moduleRequests),
);
const state0 = (await runAction("get_state")).result;
check(
  "runtime reads the state React loaded",
  state0.records.status === "ready" && state0.opportunities.length === 6 && state0.today.date.length === 10,
  `version ${state0.version}, ${state0.opportunities.length} records`,
);

// ------------------------------------------------------------------ runtime → React
section("Changes made through the runtime reach React");
const saveA = await runAction("save_opportunity", { id: A });
await waitFor(
  `(() => { const a = document.querySelector('main article a[href="/opportunities/${A}"]'); return a?.closest("article").querySelector("button[aria-pressed]").getAttribute("aria-pressed") === "true"; })()`,
);
check(
  "add: runtime save → React button shows Saved, no reload",
  saveA.status === "succeeded" && saveA.result.changed === true && (await saveButton(A)) === "true",
  `version ${state0.version} → ${saveA.result.version}`,
);
const dup = await runAction("save_opportunity", { id: A });
check(
  "duplicate: second save changes nothing",
  dup.result.ok === true && dup.result.changed === false && dup.result.version === saveA.result.version,
  dup.result.note,
);
const missing = await runAction("save_opportunity", { id: "demo-no-such-record" });
check(
  "missing record: refused with a reason, nothing changed",
  missing.status === "succeeded" && missing.result.ok === false && missing.result.field === "id",
  missing.result.reason,
);
const invalid = await runAction("save_opportunity", { id: "<script>alert(1)</script>" });
check(
  "invalid id: refused",
  invalid.result.ok === false &&
    invalid.result.field === "id" &&
    (await pageStore("store.getSnapshot().version")) === saveA.result.version,
);

// ------------------------------------------------------------------ React → runtime
section("Changes made in React reach the runtime");
await evaluate(
  `document.querySelector('main article a[href="/opportunities/${B}"]').closest("article").querySelector("button[aria-pressed]").click()`,
);
await sleep(50);
const afterClick = (await runAction("get_state")).result;
check(
  "add: React Save button → runtime sees it",
  J(afterClick.saved.ids) === J([B, A]) && afterClick.version === saveA.result.version + 1,
  J(afterClick.saved.ids),
);
const removeA = await runAction("remove_saved", { id: A });
await waitFor(
  `(() => { const a = document.querySelector('main article a[href="/opportunities/${A}"]'); return a?.closest("article").querySelector("button[aria-pressed]").getAttribute("aria-pressed") === "false"; })()`,
);
check(
  "remove: runtime removal → React button back to Save",
  removeA.result.changed === true && (await saveButton(A)) === "false",
);
const removeAgain = await runAction("remove_saved", { id: A });
check(
  "duplicate remove changes nothing",
  removeAgain.result.ok === true && removeAgain.result.changed === false,
);
const copyCheck = await evaluate(
  `window.__runAction("get_state").then(r => { r.result.saved.ids.push("demo-injected"); return true; })`,
);
check(
  "state returned to actions is a copy",
  copyCheck && J(await pageStore("store.getSnapshot().saved.ids")) === J([B]),
);

// Negative control: the same file under another URL is a second, separate instance, so a
// change there never reaches React. This is why everything must use the one URL.
const control =
  await evaluate(`import(location.origin + "/core/opportunity-store.js?v=2").then(async ({ store: copy }) => {
  const shared = (await import(location.origin + "/core/opportunity-store.js")).store;
  await copy.load();
  copy.save(${J(A)});
  return { distinct: copy !== shared, copyIds: copy.getSnapshot().saved.ids, sharedIds: shared.getSnapshot().saved.ids };
})`);
await sleep(100);
check(
  "control: a ?v= URL makes a separate store whose change React never sees",
  control.distinct &&
    control.copyIds.includes(A) &&
    !control.sharedIds.includes(A) &&
    (await saveButton(A)) === "false",
  J(control),
);
await evaluate(`localStorage.setItem("son:saved:v1", JSON.stringify(${J([B])}))`); // undo the copy's write

// ------------------------------------------------------------------ refresh
section("Persistence across a page refresh");
await runAction("save_opportunity", { id: A });
await page.reload();
await ready();
check(
  "saved list survives reload (React)",
  (await saveButton(A)) === "true" && (await saveButton(B)) === "true",
);
await bootRuntime();
const afterReload = (await runAction("get_state")).result;
check(
  "saved list survives reload (runtime)",
  J(afterReload.saved.ids) === J([A, B]),
  J(afterReload.saved.ids),
);
check(
  "records are not persisted: downloaded again",
  (await evaluate(
    `performance.getEntriesByType("resource").some(e => e.name.endsWith("/data/opportunities.json"))`,
  )) === true,
);
const storedKeys = await evaluate("Object.keys(localStorage)");
check("only the saved list is stored", J(storedKeys) === J(["son:saved:v1"]), J(storedKeys));

// ------------------------------------------------------------------ subscriptions
section("Subscribe and unsubscribe (no leaks)");
const onList = await pageStore("store.subscriberCount()");
await evaluate(`document.querySelector('header nav a[href="/about"]').click()`);
await waitFor(`location.pathname === "/about"`);
await sleep(100);
const onAbout = await pageStore("store.subscriberCount()");
// The About header's CoverageScene shows live category counts, so it holds one subscription
// of its own; every one the list held must be gone.
check(
  "leaving the list unsubscribes every component",
  onList > 1 && onAbout === 1,
  `${onList} on /opportunities → ${onAbout} on /about`,
);
for (let i = 0; i < 5; i++) {
  await evaluate(`document.querySelector('header nav a[href="/opportunities"]').click()`);
  await waitFor(
    `location.pathname === "/opportunities" && document.querySelectorAll("main article").length === 6`,
  );
  await evaluate(`document.querySelector('header nav a[href="/saved"]').click()`);
  await waitFor(`location.pathname === "/saved"`);
}
await evaluate(`document.querySelector('header nav a[href="/opportunities"]').click()`);
await waitFor(
  `location.pathname === "/opportunities" && document.querySelectorAll("main article").length === 6`,
);
await sleep(100);
const afterLoops = await pageStore("store.subscriberCount()");
check(
  "subscriber count is stable after repeated navigation",
  afterLoops === onList,
  `${onList} → ${afterLoops} after 5 round trips`,
);

// ------------------------------------------------------------------ another context
section("Update from another browsing context (storage event)");
await evaluate(`(async () => {
  const frame = document.createElement("iframe");
  // A same-origin document that may be framed: the deployed pages refuse every frame, even
  // their own site's (frame-ancestors 'none', T13), and only the bridge folder is frameable.
  frame.src = "/bridge/agent-manifest.json";
  frame.title = "test";
  frame.style.display = "none";
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener("load", r, { once: true }));
  window.__frame = frame;
  return true;
})()`);
// The iframe has its own module map, so its store is a separate instance, like another tab.
// Evaluated through DevTools: the page's CSP forbids eval, and the app needs none.
const other = await page.evaluateInFrame(
  "/bridge/agent-manifest.json",
  `import(location.origin + "/core/opportunity-store.js").then(async ({ store }) => { await store.load(); return store.remove(${J(B)}); })`,
);
await waitFor(
  `(() => { const a = document.querySelector('main article a[href="/opportunities/${B}"]'); return a?.closest("article").querySelector("button[aria-pressed]").getAttribute("aria-pressed") === "false"; })()`,
);
check(
  "removal in the other context updates this page",
  other.changed === true && (await saveButton(B)) === "false",
  J(await pageStore("store.getSnapshot().saved.ids")),
);
await evaluate(
  `window.__frame.contentWindow.localStorage.setItem("son:saved:v1", '[42, "<b>x</b>", ${J(A)}, ${J(A)}]')`,
);
await sleep(200);
check(
  "invalid data from the other context is cleaned on read",
  J(await pageStore("store.getSnapshot().saved.ids")) === J([A]),
);
await evaluate("window.__frame.remove()");

// ------------------------------------------------------------------ missing records
section("Missing records");
await evaluate(`localStorage.setItem("son:saved:v1", JSON.stringify([${J(A)}, "demo-retired-record"]))`);
await goto(base + "/saved");
await waitFor(`document.querySelectorAll("main article").length === 1`);
check(
  "saved page lists what exists and reports what does not",
  await evaluate(`document.body.textContent.includes("1 saved item is no longer listed")`),
);
await evaluate(
  `[...document.querySelectorAll("main button")].find(b => b.textContent.includes("Remove it from the list")).click()`,
);
await sleep(100);
check(
  "removing missing ids updates state and storage",
  !(await evaluate(`document.body.textContent.includes("no longer listed")`)) &&
    (await evaluate(`localStorage.getItem("son:saved:v1")`)) === J([A]),
);

// ------------------------------------------------------------------ console
section("Console");
check(
  "no console errors, warnings or failed requests",
  page.problems.length === 0,
  page.problems.slice(0, 5).join(" | "),
);

await evaluate("localStorage.clear()");
page.close();
process.exit(finish());
