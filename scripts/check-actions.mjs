#!/usr/bin/env node
// Browser tests of the website actions (T7) through the documented integration, unchanged:
//   1. /agent-manifest.json is fetched from the site, as the runtime does;
//   2. runtime/action-transport.js loadActionModule() imports its actions.module;
//   3. runtime/runner.js buildToolTable() turns actions.agentTools into website_* tools for
//      this site's own (top-level) agents, and gives a partner network none of them;
//   4. runtime/runner.js dispatchToolCall() runs each tool exactly as a model's call is run;
//   5. the save tool opens the page's own approval dialog; only "Save it" writes.
// Runs on the live verified data, in headless Chrome.
//
//   npx vite preview --port 4173 --strictPort   → node scripts/check-actions.mjs http://localhost:4173

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { launch, reporter } from "./lib/cdp.mjs";

const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const base = (process.argv[2] || "").replace(/\/$/, "");
if (!base) {
  console.error("Usage: node scripts/check-actions.mjs <base-url>");
  process.exit(2);
}
const page = await launch();
const { check, section, finish } = reporter();
const { evaluate, waitFor, goto } = page;
const J = JSON.stringify;
const NAMES = [
  "search_opportunities",
  "filter_opportunities",
  "get_opportunity_details",
  "compare_opportunities",
  "get_partner_sites",
  "check_my_readiness",
  "get_my_plan",
  "save_opportunity",
];

// Boots the runtime's action layer in the page from the site's own manifest.
const boot = () =>
  evaluate(`(async () => {
    const origin = location.origin;
    const { ActionRegistry } = await import(origin + "/runtime/actions.js");
    const { loadActionModule } = await import(origin + "/runtime/action-transport.js");
    const runner = await import(origin + "/runtime/runner.js");
    const manifest = await (await fetch(origin + "/agent-manifest.json")).json();
    const registry = new ActionRegistry();
    const network = { name: "opportunity_concierge", classifyTool: () => ({ kind: "missing" }), config: { tools: [] } };
    const scope = { base: origin + "/", network: network.name };
    await loadActionModule(registry, scope, manifest);
    const trace = { note() {} };
    const ctx = { network, actions: registry, baseOrigin: scope.base, manifest, isTop: true, trace,
      confirmWebsiteActions: async () => true };
    const table = await runner.buildToolTable(ctx, { tools: [] }, [], null);
    const partner = await runner.buildToolTable({ ...ctx, isTop: false }, { tools: [] }, [], null);
    window.__tool = (name, args) => runner.dispatchToolCall(ctx, table.toolByName.get(name), args, null, [])
      .then((receipt) => receipt, (error) => ({ thrown: String(error.message || error) }));
    window.__prepare = (name, args) => { try { registry.prepare({ kind: "action", action: table.toolByName.get(name).ref, arguments: args }); return "accepted"; } catch (e) { return String(e.message); } };
    return {
      catalog: registry.catalog(scope).map((a) => [a.name, a.effect, a.availability]),
      tools: [...table.toolByName.keys()],
      schemas: table.toolSchemas.map((s) => s.function?.name ?? s.name),
      partnerTools: [...partner.toolByName.keys()],
      issues: registry.discoveryIssues,
    };
  })()`);
const tool = (name, args) => evaluate(`window.__tool(${J(name)}, ${J(args)})`);
const pageState = () =>
  evaluate(`import(location.origin + "/core/opportunity-store.js").then(({ store }) => JSON.stringify({
    version: store.getSnapshot().version, saved: store.getSnapshot().saved, url: location.href,
    stored: localStorage.getItem("son:saved:v1"),
    inputs: [...document.querySelectorAll("main input, main select")].map(e => e.value) }))`);
const saveButton = (id) =>
  evaluate(`(() => { const a = document.querySelector('main article a[href="/opportunities/${id}"]');
    return a?.closest("article").querySelector("button[aria-pressed]")?.getAttribute("aria-pressed") ?? null; })()`);
const dialog = () =>
  evaluate(`(() => { const d = [...document.querySelectorAll("dialog")].find(x => x.open);
    return d ? { title: d.querySelector("h2")?.textContent.trim(), text: d.textContent, focused: document.activeElement === d.querySelector("h2"),
      buttons: [...d.querySelectorAll("button")].map(b => b.textContent.trim()) } : null; })()`);
const clickDialogButton = (label) =>
  evaluate(
    `[...document.querySelector("dialog[open]").querySelectorAll("button")].find(b => b.textContent.trim() === ${J(label)}).click()`,
  );

await page.viewport(1280, 900);
await goto(base + "/");
await evaluate("localStorage.clear()");
await goto(base + "/opportunities?category=resource");
await waitFor(`document.querySelectorAll("main article").length > 0`);

// ------------------------------------------------------------------ registration
section("Registration through the official runtime");
const booted = await boot();
check(
  "loadActionModule registered exactly the manifest's agentTools, local-only",
  J(booted.catalog) ===
    J([
      ["search_opportunities", "read", "local-only"],
      ["filter_opportunities", "read", "local-only"],
      ["get_opportunity_details", "read", "local-only"],
      ["compare_opportunities", "read", "local-only"],
      ["get_partner_sites", "read", "local-only"],
      ["check_my_readiness", "read", "local-only"],
      ["get_my_plan", "read", "local-only"],
      ["save_opportunity", "write", "local-only"],
    ]) && booted.issues.length === 0,
  J(booted.catalog),
);
check(
  "buildToolTable gives this site's agents website_* tools for all eight",
  J(booted.tools) === J(NAMES.map((n) => `website_${n}`)),
  booted.tools.join(", "),
);
check("a partner network gets none of them", booted.partnerTools.length === 0, J(booted.partnerTools));
const modules = await evaluate(
  `performance.getEntriesByType("resource").map(e => new URL(e.name)).filter(u => /site-actions\\.js|opportunity-store\\.js|profile-store\\.js|plan-store\\.js|readiness\\.js|action-approval\\.js/.test(u.pathname)).map(u => u.pathname + u.search)`,
);
check(
  "actions, store, profile, plan and approval modules each load once, without a query",
  J([...modules].sort()) ===
    J([
      "/core/action-approval.js",
      "/core/opportunity-store.js",
      "/core/plan-store.js",
      "/core/profile-store.js",
      "/core/readiness.js",
      "/site-actions.js",
    ]),
  J(modules),
);

// ------------------------------------------------------------------ reads
section("Read tools, called as the model calls them");
const before = await pageState();
const search = await tool("website_search_opportunities", { query: "web development" });
check(
  "website_search_opportunities succeeds with real results",
  search.status === "succeeded" &&
    search.result.ok &&
    search.result.results.some((r) => r.id === "mdn-learn-web-development"),
  J(search.result?.results?.map((r) => r.id)),
);
const filter = await tool("website_filter_opportunities", {
  somalia_eligibility: "confirmed",
  open_only: true,
  limit: 25,
});
check(
  "website_filter_opportunities: confirmed for Somalia and open",
  filter.status === "succeeded" &&
    J(filter.result.results.map((r) => r.id).sort()) ===
      J([
        "aims-ai-masters",
        "brunei-bdgs",
        "daad-epos-development-postgraduate",
        "erasmus-mundus-joint-masters",
        "isdb-icf-undergraduate-ldmc",
        "isdb-merit-phd-msp",
        "isdb-msc-ldmc",
        "joint-japan-world-bank",
        "romania-mfa",
        "turkiye-isdb-joint-2027-graduate",
        "turkiye-isdb-joint-2027-undergraduate",
        "turkiye-scholarships",
        "udst-amiri",
      ]),
  J(filter.result?.results?.map((r) => r.id)),
);
const details = await tool("website_get_opportunity_details", { id: "harvard-cs50x" });
check(
  "website_get_opportunity_details returns the verified record",
  details.status === "succeeded" &&
    details.result.opportunity.deadline.date === "2027-06-30" &&
    details.result.opportunity.cost_details.certificate === "free",
  J(details.result?.opportunity?.deadline),
);
const compare = await tool("website_compare_opportunities", {
  ids: ["exercism", "mdn-learn-web-development"],
});
check(
  "website_compare_opportunities compares side by side",
  compare.status === "succeeded" &&
    compare.result.opportunities.length === 2 &&
    compare.result.same_in_all.includes("category"),
  J(compare.result?.same_in_all),
);
const readiness = await tool("website_check_my_readiness", { ids: ["isdb-msc-ldmc"] });
check(
  "website_check_my_readiness without a profile points to the profile page",
  readiness.status === "succeeded" &&
    readiness.result.profile === "missing" &&
    readiness.result.profile_page === "/profile",
  J(readiness.result),
);
check("reads leave the page, the URL, the form and storage as they were", (await pageState()) === before);
const rejected = await evaluate(`[
  window.__prepare("website_get_opportunity_details", { id: "made-up" }),
  window.__prepare("website_search_opportunities", { query: "x", url: "https://evil.example/" }),
  window.__prepare("website_compare_opportunities", { ids: ["exercism"] }),
  window.__prepare("website_save_opportunity", { id: "<img src=x onerror=alert(1)>" }),
]`);
check(
  "the runtime rejects unknown ids, extra arguments and bad counts before anything runs",
  rejected.every((r) => /^(Invalid|Unexpected|Missing)/.test(r)),
  J(rejected),
);

// ------------------------------------------------------------------ the write
section("website_save_opportunity asks the visitor first");
const pending = evaluate(
  `window.__pending = window.__tool("website_save_opportunity", { id: "exercism" }); true`,
);
await pending;
await waitFor(`!!document.querySelector("dialog[open]")`);
const shown = await dialog();
check(
  "the page's dialog names the change, the item and the exact call",
  shown?.title === "Save this opportunity?" &&
    /Exercism/.test(shown.text) &&
    /save_opportunity/.test(shown.text) &&
    /"id": "exercism"/.test(shown.text) &&
    shown.focused &&
    J(shown.buttons.slice(-2)) === J(["Don't save", "Save it"]),
  J(shown),
);
const axe = await evaluate(`(async () => {
  if (!window.axe) { ${axeSource}; }
  const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa","best-practice"] } });
  return r.violations.map(v => v.id + ": " + v.help);
})()`);
check("axe finds no accessibility problems with the approval dialog open", axe.length === 0, axe.join(" | "));
check("nothing is saved while the dialog is open", (await saveButton("exercism")) === "false");
await clickDialogButton("Don't save");
const declined = await evaluate("window.__pending");
check(
  "declining returns a refusal and writes nothing",
  declined.status === "succeeded" &&
    declined.result.ok === false &&
    declined.result.declined === true &&
    (await saveButton("exercism")) === "false" &&
    (await pageState()) === before,
  J(declined.result),
);

// A new request straight after a declined one must wait for the visitor. Before T14 the last
// dialog's late "close" event declined many of them (QA-05), so this repeats it.
const unasked = await evaluate(`(async () => {
  const { requestApproval } = await import(location.origin + "/core/action-approval.js");
  const request = (title) => ({ action: "test", origin: location.origin, title, summary: "", details: [], arguments: {} });
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const shown = async (title) => {
    for (let i = 0; i < 400; i++) {
      const d = document.querySelector("dialog[open]");
      if (d?.textContent.includes(title)) return d;
      await pause(5);
    }
    return null;
  };
  const decline = (d) => [...(d?.querySelectorAll("button") ?? [])].find((b) => b.textContent.trim() === "Don't allow")?.click();
  let count = 0;
  for (let i = 0; i < 60; i++) {
    const first = requestApproval(request("First"));
    decline(await shown("First"));
    await first;
    let answered = false;
    const second = requestApproval(request("Second")).then(() => (answered = true));
    await shown("Second");
    await pause(40);
    if (answered) count++;
    else decline(document.querySelector("dialog[open]"));
    await second;
    await pause(20);
  }
  return count;
})()`);
check(
  "60 requests, each straight after a declined one, all wait for the visitor",
  unasked === 0,
  `${unasked} answered by themselves`,
);

await evaluate(`window.__pending = window.__tool("website_save_opportunity", { id: "exercism" }); true`);
await waitFor(`!!document.querySelector("dialog[open]")`);
await evaluate(
  `document.querySelector("dialog[open]").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); document.querySelector("dialog[open]").close()`,
);
const escaped = await evaluate("window.__pending");
check(
  "closing the dialog (Escape or ×) also declines",
  escaped.result?.declined === true && (await saveButton("exercism")) === "false",
  J(escaped.result),
);

await evaluate(`window.__pending = window.__tool("website_save_opportunity", { id: "exercism" }); true`);
await waitFor(`!!document.querySelector("dialog[open]")`);
await clickDialogButton("Save it");
const approved = await evaluate("window.__pending");
await waitFor(`(() => { const a = document.querySelector('main article a[href="/opportunities/exercism"]');
  return a?.closest("article").querySelector("button[aria-pressed]")?.getAttribute("aria-pressed") === "true"; })()`);
check(
  "approving saves through the page's own store: the page's Save button updates at once",
  approved.status === "succeeded" &&
    approved.result.ok &&
    approved.result.changed &&
    (await saveButton("exercism")) === "true",
  J(approved.result),
);
check(
  "the save is in this browser's saved list",
  J(JSON.parse(await evaluate(`localStorage.getItem("son:saved:v1")`))) === J(["exercism"]),
);
const again = await tool("website_save_opportunity", { id: "exercism" });
check(
  "saving it again changes nothing and opens no dialog",
  again.result.ok && again.result.changed === false && (await dialog()) === null,
  J(again.result),
);
const afterReads = await tool("website_search_opportunities", { query: "exercism" });
check("reads report the visitor's save", afterReads.result.results[0].saved === true);

await goto(base + "/saved");
await waitFor(`document.querySelectorAll("main article").length > 0`);
check(
  "the Saved page lists it after a reload",
  J(await evaluate(`[...document.querySelectorAll("main article h3")].map(h => h.textContent.trim())`)) ===
    J(["Exercism"]),
);

// ------------------------------------------------------------------ no dialog, no write
section("Without the page's dialog, the write is refused");
await goto(base + "/opportunities");
await waitFor(`document.querySelectorAll("main article").length > 0`);
const noDialog = await evaluate(`(async () => {
  const origin = location.origin;
  const { ActionRegistry } = await import(origin + "/runtime/actions.js");
  const { loadActionModule } = await import(origin + "/runtime/action-transport.js");
  const approval = await import(origin + "/core/action-approval.js");
  const manifest = await (await fetch(origin + "/agent-manifest.json")).json();
  const registry = new ActionRegistry();
  const scope = { base: origin + "/", network: "n" };
  await loadActionModule(registry, scope, manifest);
  // Take the page's dialog away, as on a page that never mounted it.
  const restore = approval.setApprover(async () => true);
  restore();
  const entry = [...registry.entries.values()].find((e) => e.name === "save_opportunity");
  const [receipt] = await registry.execute([{ entry, args: { id: "freecodecamp" } }], async () => true, "t");
  return receipt;
})()`);
check(
  "with no approver the save is declined and nothing is written",
  noDialog.result?.declined === true &&
    JSON.parse(await evaluate(`localStorage.getItem("son:saved:v1")`)).includes("freecodecamp") === false,
  J(noDialog.result),
);

// ------------------------------------------------------------------ console and network
section("Console and network");
check(
  "no console errors, warnings or failed requests",
  page.problems.length === 0,
  page.problems.slice(0, 5).join(" | "),
);
const origin = new URL(base).origin;
const foreign = [
  ...new Set(page.requests.filter((u) => !u.startsWith(origin) && !/^(data|blob|about):/.test(u))),
];
check("no requests to other origins", foreign.length === 0, foreign.slice(0, 5).join(", "));

await evaluate("localStorage.clear()");
page.close();
process.exit(finish());
