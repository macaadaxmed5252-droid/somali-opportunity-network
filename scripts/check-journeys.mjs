#!/usr/bin/env node
// Visitor journeys from start to end (T14), on the production build in a real browser:
//
//   npm run build
//   node scripts/check-journeys.mjs             # scripted model
//   node scripts/check-journeys.mjs --live      # the research journeys again on a real model
//   node scripts/check-journeys.mjs --site https://…   # the deployed site instead (T15)
//
// What is real: the built site with vercel.json's headers (scripts/lib/vercel-static.mjs), the
// official runtime, the agent network, the website actions, the store and the published data.
// What is scripted: the model (scripts/lib/mock-router.mjs, mode "journey"). It chooses the
// tools and writes its answers only from their results, so these checks prove the system
// around the model, not a model's judgement; --live tests that, with LLM_API_KEY (and
// LLM_BASE_URL, LLM_MODEL) from the environment or the git-ignored .env.local.
//
// Expected results come from public/data/opportunities.json, read here on its own: the site's
// search code is not used to check itself. For every page load the script also records
// exceptions, unhandled promise rejections, console errors and failed requests; only faults a
// journey causes on purpose are left out, inside expectFaults().
//
// Asking the real partner and approving it needs the internet: npm run check:partner.

import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launch, reporter, sleep } from "./lib/cdp.mjs";
import { startMockRouter } from "./lib/mock-router.mjs";
import { openSite } from "./lib/vercel-static.mjs";
import { PARTNER_SITES } from "../public/core/partner-sites.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (!existsSync(path.join(root, "dist", "index.html"))) {
  console.error("Run npm run build first.");
  process.exit(2);
}
const J = JSON.stringify;
const KEY = "test-key-not-a-secret";
const live = process.argv.includes("--live");
const DATA = JSON.parse(readFileSync(path.join(root, "public/data/opportunities.json"), "utf8")).records;
const byId = Object.fromEntries(DATA.map((r) => [r.id, r]));
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const vercel = JSON.parse(readFileSync(path.join(root, "vercel.json"), "utf8"));
const site = await openSite(path.join(root, "dist"), vercel);
const base = site.url;
const router = await startMockRouter();
const page = await launch();
await page.allowLocalNetwork(base);
const { check, section, finish } = reporter();
const { evaluate, waitFor, goto } = page;

// ------------------------------------------------------------------ expected facts
const same = (a, b) => J([...a].sort()) === J([...b].sort());
const ids = (records) => records.map((r) => r.id);
const eligible = (r) => r.country_restrictions.somalia === "eligible";
const noCost = (r) => ["free", "funded", "free_with_paid_certificate"].includes(r.cost.type);
const mentions = (r, word) => J([r.title, r.provider, r.summary, r.tags]).toLowerCase().includes(word);
const PYTHON = DATA.filter((r) => mentions(r, "python") && noCost(r));
const SCHOLARSHIPS = DATA.filter((r) => r.category === "scholarship" && eligible(r));
const STATUS = (r) =>
  !eligible(r)
    ? "not_stated"
    : ({ all_countries: "all_countries", country_group: "group_includes_somalia" }[
        r.country_restrictions.scope
      ] ?? "named");
const KNOWN_URLS = new Set(
  [
    ...DATA.flatMap((r) => [
      r.official_url,
      r.source_url,
      r.country_restrictions.source_url,
      ...(r.additional_sources ?? []),
    ]),
    ...PARTNER_SITES.flatMap((p) => [p.page_url, p.network_url, p.origin]),
  ].filter(Boolean),
);
const trim = (url) => url.replace(/[).,;:|*_\]]+$/, "").replace(/\/$/, "");
const KNOWN = new Set([...KNOWN_URLS].map(trim));

// ------------------------------------------------------------------ page helpers
const sent = [];
const exceptions = [];
const policy = [];
page.on((msg) => {
  if (msg.method === "Network.requestWillBeSent") sent.push(msg.params.request.url);
  // DevTools reports an unhandled promise rejection as an exception "Uncaught (in promise)".
  if (msg.method === "Runtime.exceptionThrown")
    exceptions.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  if (msg.method === "Log.entryAdded" && /Content.Security.Policy|Trusted/i.test(msg.params.entry.text))
    policy.push(msg.params.entry.text);
});

/** Runs a journey step that breaks something on purpose: its network errors are expected. */
async function expectFaults(run) {
  page.quiet = true; // exceptions and policy violations are still recorded above
  try {
    return await run();
  } finally {
    await sleep(300);
    page.quiet = false;
  }
}
const heading = () => evaluate(`document.querySelector("main h1")?.textContent.trim() || ""`);
const mainText = () => evaluate(`document.querySelector("main")?.innerText || ""`);
const open = async (url) => {
  await goto(base + url);
  await waitFor(
    `!!document.querySelector("main h1") && ![...document.querySelectorAll('main [role="status"]')].some((e) => /^(Loading|Starting)/.test(e.textContent.trim()))`,
    15000,
  );
};
const cardIds = () =>
  evaluate(
    `[...document.querySelectorAll("main article")].map((a) => a.querySelector('a[href^="/opportunities/"]').getAttribute("href").split("/").pop())`,
  );
const cardText = (id) =>
  evaluate(
    `[...document.querySelectorAll("main article")].find((a) => a.querySelector('a[href="/opportunities/${id}"]'))?.innerText || ""`,
  );
const clickButton = (text, scope = "main") =>
  evaluate(
    `(() => { const b = [...document.querySelectorAll(${J(`${scope} button`)})].find((b) => b.checkVisibility() && b.textContent.trim().startsWith(${J(text)})); if (!b) throw new Error("no button " + ${J(text)}); b.click(); return true; })()`,
  );
const savedIds = () => evaluate(`JSON.parse(localStorage.getItem("son:saved:v1") || "[]")`);
const overflow = () =>
  evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
const axe = async (label) => {
  const violations = await evaluate(`(async () => {
    if (!window.axe) { ${axeSource}; }
    const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"] } });
    return r.violations.map((v) => v.impact + " " + v.id + ": " + v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | "));
  })()`);
  check(`axe, ${label}: no WCAG A or AA violation`, violations.length === 0, violations.join(" || "));
};

// ------------------------------------------------------------------ assistant helpers
const phase = () =>
  evaluate(`document.querySelector('[data-testid="assistant-status"]')?.dataset.phase || ""`);
/** Saves an AI provider setup, as the settings panel does, and opens the assistant. */
async function connect({ url = router.url("journey"), model = "mock-model", key = KEY } = {}) {
  await evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); const now = new Date().toISOString();
    localStorage.setItem("nsweb-byok-profiles-v1", JSON.stringify({ version: 1, selectedId: "t", updatedAt: now,
      profiles: [{ id: "t", name: "Test", key: ${J(key)}, model: ${J(model)}, router: ${J(url)}, runner: false, updatedAt: now }] })); })()`);
  await goto(`${base}/assistant`);
  await waitFor(
    `["ready","boot_failed"].includes(document.querySelector('[data-testid="assistant-status"]')?.dataset.phase)`,
    20000,
  );
}
/** Types a message with the keyboard and presses Enter, as a visitor does. */
async function send(text) {
  await evaluate(`document.querySelector("#ns-input").focus()`);
  await page.type(text);
  await page.key("Enter");
  await waitFor(
    `document.querySelector('[data-testid="assistant-status"]')?.dataset.phase === "running"`,
    3000,
  );
}
async function finished(timeout = 60000) {
  await waitFor(
    `["done","failed","stopped"].includes(document.querySelector('[data-testid="assistant-status"]')?.dataset.phase) &&
      !document.querySelector('.ns-inputbar[data-turn-active="true"]')`,
    timeout,
  );
  return evaluate(`(() => {
    const last = [...document.querySelectorAll("#ns-msgs .ns-msg.bot")].at(-1);
    const ev = window.__nsweb.trace.events;
    const turn = ev.slice(ev.map((e) => e.kind === "run" && e.phase === "start").lastIndexOf(true));
    return {
      phase: document.querySelector('[data-testid="assistant-status"]').dataset.phase,
      answer: last?.innerText || "",
      links: [...(last?.querySelectorAll("a") || [])].map((a) => a.href),
      agents: turn.filter((e) => e.kind === "agent" && e.phase === "start").map((e) => e.agent),
      tools: turn.filter((e) => e.kind === "tool_result").map((e) => ({ agent: e.agent, tool: e.tool, preview: String(e.preview || "") })),
    }; })()`);
}
async function ask(text) {
  const from = router.log.length;
  await send(text);
  return { ...(await finished(live ? 130000 : 60000)), calls: router.log.slice(from) };
}
const urlsIn = (text) => (text.match(/https?:\/\/[^\s<>"|]+/g) || []).map(trim);
/** Every link is one the site published, and every listed record agrees with the data file. */
function factsProblem({ answer, links }) {
  const unknown = [...urlsIn(answer), ...links.map(trim)].filter((u) => !KNOWN.has(u));
  if (unknown.length) return `links not in the data: ${unknown.join(", ")}`;
  const rows = answer.matchAll(/id: (\S+) \| ([^|]+) \| Somalia: (\S+) \| ([^\n]+)/g);
  for (const [, id, title, status, rest] of rows) {
    const r = byId[id];
    if (!r) return `unknown id ${id}`;
    if (title.trim() !== r.title) return `${id}: title ${title}`;
    if (status !== STATUS(r)) return `${id}: status ${status}, published ${STATUS(r)}`;
    if (!rest.includes(trim(r.official_url))) return `${id}: official link missing`;
  }
  return "";
}
const listed = (answer) => [...answer.matchAll(/id: (\S+) \|/g)].map((m) => m[1]);
const researched = (r) => J(r.agents) === J(["opportunity_concierge", "opportunity_researcher"]);
const approvalOpen = () =>
  waitFor(`!!document.querySelector('dialog[open] [data-testid="approve-action"]')`, 15000);
const PYTHON_QUESTION = "Find free Python courses accessible from Somalia.";
const SAVE_REQUEST = "Save the Elements of AI course to my list.";

try {
  await page.viewport(1280, 900);

  // ---------------------------------------------------------------- 1
  section("1. Find free Python courses accessible from Somalia");
  await open("/");
  await evaluate(`document.querySelector('main input[type="search"]').focus()`);
  await page.type("python");
  await page.key("Enter");
  // The address changes before the page does, so wait for the results section itself.
  await waitFor(
    `location.search === "?q=python" && document.querySelector('section[aria-label="Results"]')?.getAttribute("aria-busy") === "false"`,
  );
  const allPython = DATA.filter((r) => mentions(r, "python"));
  check(
    "home search finds exactly the records that mention Python",
    same(await cardIds(), ids(allPython)),
    J(await cardIds()),
  );
  await open("/opportunities?q=python&cost=no_cost");
  check(
    "with the free filter: the free ones",
    PYTHON.length > 0 && same(await cardIds(), ids(PYTHON)),
    J(await cardIds()),
  );
  let honest = true;
  for (const r of PYTHON)
    honest &&= (await cardText(r.id)).includes("Eligibility not stated") === !eligible(r);
  check("each card says plainly that eligibility from Somalia is not stated", honest);
  await open("/opportunities?q=python&cost=no_cost&eligibility=confirmed");
  check(
    "none is confirmed for Somalia, and the page says so instead of guessing",
    !PYTHON.some(eligible) &&
      (await cardIds()).length === 0 &&
      /No opportunities match/.test(await mainText()),
  );
  await connect();
  const py = await ask(PYTHON_QUESTION);
  check(
    "assistant: the same records",
    py.phase === "done" && same(listed(py.answer), ids(PYTHON)),
    py.answer.slice(0, 160),
  );
  check(
    "assistant: title, Somalia status and link of each agree with the data",
    factsProblem(py) === "",
    factsProblem(py),
  );
  await axe("assistant with an answer");

  // ---------------------------------------------------------------- 2
  section("2. Find scholarships with verified eligibility");
  const sch = await ask("Find scholarships that Somali applicants can apply for.");
  check(
    "assistant, same chat: every scholarship with published evidence, and no other",
    SCHOLARSHIPS.length > 0 && same(listed(sch.answer), ids(SCHOLARSHIPS)),
    J(listed(sch.answer)),
  );
  check("assistant: facts agree with the data", factsProblem(sch) === "", factsProblem(sch));
  await open("/opportunities?category=scholarship&eligibility=confirmed");
  check("page filters: the same list", same(await cardIds(), ids(SCHOLARSHIPS)), J(await cardIds()));
  for (const r of SCHOLARSHIPS) {
    await open(`/opportunities/${r.id}`);
    const { evidence, source_url: source } = r.country_restrictions;
    check(
      `${r.id}: the evidence and its source are on the page`,
      (await mainText()).includes(evidence) &&
        (await evaluate(
          `[...document.querySelectorAll("main a")].some((a) => a.getAttribute("href") === ${J(source)})`,
        )),
    );
  }

  // ---------------------------------------------------------------- 3
  section("3. Compare three courses");
  await connect();
  const cmp = await ask("Compare three courses.");
  const compared = listed(cmp.answer);
  check(
    "three different courses are compared by the real action",
    cmp.phase === "done" &&
      new Set(compared).size === 3 &&
      compared.every((id) => byId[id]?.category === "course") &&
      cmp.tools.some(
        (t) => t.tool === "website_compare_opportunities" && /"status":"succeeded"/.test(t.preview),
      ),
    J(compared),
  );
  check("their facts agree with the data", factsProblem(cmp) === "", factsProblem(cmp));
  const differ = cmp.answer.match(/Differ in:[^\n]*/)?.[0] ?? "";
  check(
    "it names what differs, and not what is the same",
    ["certificate", "cost"].every(
      (field) =>
        new RegExp(`\\b${field}\\b`).test(differ) ===
        new Set(compared.map((id) => (field === "cost" ? byId[id]?.cost.type : byId[id]?.cost.certificate)))
          .size >
          1,
    ) && /deadline|level/.test(differ),
    differ,
  );

  // ---------------------------------------------------------------- 4
  section("4. Retrieve opportunity details");
  const wrong = [];
  for (const r of DATA) {
    await open(`/opportunities/${r.id}`);
    const text = await mainText();
    const hrefs = await evaluate(
      `[...document.querySelectorAll("main a[href^='http']")].map((a) => a.getAttribute("href"))`,
    );
    if ((await heading()) !== r.title) wrong.push(`${r.id}: heading`);
    for (const fact of [r.provider, r.description, r.eligibility, r.cost.note, r.deadline.note, r.duration])
      if (fact && !text.includes(fact)) wrong.push(`${r.id}: missing "${fact.slice(0, 50)}"`);
    if (!hrefs.includes(r.official_url)) wrong.push(`${r.id}: official link`);
    if (hrefs.some((h) => !KNOWN_URLS.has(h))) wrong.push(`${r.id}: a link not in its data`);
    if (/\bundefined\b|\bnull\b|\bNaN\b|\[object /.test(text)) wrong.push(`${r.id}: raw value`);
  }
  check(
    `all ${DATA.length} detail pages show their published facts and links`,
    wrong.length === 0,
    wrong.join("; "),
  );
  await connect();
  const details = await ask("Tell me about CS50x.");
  const cs50 = byId["harvard-cs50x"];
  check(
    "assistant: reads the record and gives its description and check date",
    details.answer.includes(cs50.description.slice(0, 60)) &&
      details.answer.includes(cs50.verification_date) &&
      factsProblem(details) === "",
    factsProblem(details) || details.answer.slice(0, 160),
  );

  // ---------------------------------------------------------------- 5
  section("5. Save and unsave opportunities");
  await evaluate("localStorage.clear()");
  await open("/opportunities");
  // Keyboard only: Tab from the top of the page to the first card's Save button.
  let label = "";
  for (let i = 0; i < 60 && !/^Save/.test(label); i++) {
    await page.key("Tab");
    label = await evaluate(
      `document.activeElement.matches("main article button[aria-pressed]") ? document.activeElement.textContent.trim() : ""`,
    );
  }
  const first = (await cardIds())[0];
  await page.key(" ");
  await waitFor(`document.activeElement.getAttribute("aria-pressed") === "true"`);
  check("keyboard only: Tab to Save, Space saves", J(await savedIds()) === J([first]), label);
  const { nodes } = await page.send("Accessibility.getFullAXTree");
  const names = nodes
    .filter((n) => n.role?.value === "button" && /^Saved? /.test(n.name?.value || ""))
    .map((n) => n.name.value);
  check(
    "screen readers hear which opportunity each button saves",
    names.length === DATA.length && names.includes(`Saved ${byId[first].title}`),
    names[0],
  );
  await open("/saved");
  check("it is on the Saved page after a new page load", J(await cardIds()) === J([first]));
  await clickButton("Saved");
  await waitFor(`document.body.textContent.includes("Nothing saved yet")`);
  check("unsaving there empties the list and the storage", J(await savedIds()) === "[]");

  await connect();
  await send(SAVE_REQUEST);
  await approvalOpen();
  await axe("assistant with the approval dialog open");
  await clickButton("Don't save", "dialog[open]");
  const declined = await finished();
  check(
    "assistant, declined: nothing is saved and the assistant is told",
    J(await savedIds()) === "[]" && /did not approve/.test(declined.answer),
    declined.answer.slice(0, 160),
  );
  await send(SAVE_REQUEST);
  await approvalOpen();
  check("assistant: nothing is saved while the dialog waits", J(await savedIds()) === "[]");
  await clickButton("Save it", "dialog[open]");
  const approved = await finished();
  check(
    "assistant, approved: saved, and the assistant is told",
    J(await savedIds()) === J(["elements-of-ai-introduction"]) && /"changed":true/.test(approved.answer),
    approved.answer.slice(0, 160),
  );
  await evaluate(`document.querySelector('header a[href="/saved"]').click()`);
  await waitFor(`location.pathname === "/saved" && document.querySelectorAll("main article").length === 1`);
  check(
    "the Saved page shows it at once, without a reload",
    (await cardIds())[0] === "elements-of-ai-introduction",
  );

  // ---------------------------------------------------------------- 6, 7
  section("6 and 7. The Concierge delegates research to the Researcher");
  await connect();
  const del = await ask(PYTHON_QUESTION);
  check("two agents ran, the concierge first (runtime trace)", researched(del), J(del.agents));
  const isConcierge = (call) => call.tools.includes("opportunity_researcher");
  const order = del.calls.map((c) => (isConcierge(c) ? "C" : "R")).join(" ");
  check("the model calls: concierge, researcher twice (read, answer), concierge", order === "C R R C", order);
  const READS = [
    "website_search_opportunities",
    "website_filter_opportunities",
    "website_get_opportunity_details",
    "website_compare_opportunities",
  ];
  check(
    "only the researcher is offered the reads; only the concierge the save and the partner",
    del.calls.every((c) =>
      isConcierge(c)
        ? !READS.some((t) => c.tools.includes(t)) &&
          c.tools.includes("website_save_opportunity") &&
          c.tools.includes("opportunity_compass")
        : READS.every((t) => c.tools.includes(t)) &&
          !c.tools.includes("website_save_opportunity") &&
          !c.tools.includes("opportunity_compass"),
    ),
  );
  check(
    "the Agents panel shows the visitor the researcher",
    await evaluate(
      `/researcher/i.test(document.querySelector('#agent-app [data-ns-slot="agents"]').textContent)`,
    ),
  );
  const none = await ask("Find courses about underwater welding.");
  check(
    "a subject the site does not have: says so, offers no record and no link",
    none.phase === "done" &&
      /No record/.test(none.answer) &&
      !listed(none.answer).length &&
      !none.links.length,
    none.answer.slice(0, 160),
  );

  // ---------------------------------------------------------------- 8
  section("8. Reject an external peer request (approving: npm run check:partner)");
  const partnerHost = new URL(PARTNER_SITES[0].origin).host;
  const toPartner = () => sent.filter((u) => /^https?:/.test(u) && new URL(u).host === partnerHost);
  await connect();
  await send("Are there PhD positions about machine learning?");
  const card = `[...document.querySelectorAll(".ns-consent")].find((c) => c.querySelector(".ns-consent-actions"))`;
  const shown = await waitFor(`!!${card}`, 15000);
  const cardBody = await evaluate(`${card}?.innerText || ""`);
  check(
    "a consent card shows the partner, its host and the exact words to send",
    shown &&
      cardBody.includes(PARTNER_SITES[0].name) &&
      cardBody.includes(partnerHost) &&
      cardBody.includes("PhD calls about machine learning"),
    cardBody.replace(/\s+/g, " ").slice(0, 200),
  );
  await axe("assistant with the consent card open");
  await evaluate(`${card}.querySelector('button[data-d="decline"]').click()`);
  const refused = await finished();
  check(
    "rejected: the assistant is told, and nothing went to the partner",
    refused.phase === "done" && /declin/i.test(refused.answer) && toPartner().length === 0,
    refused.answer.slice(0, 120),
  );
  const after = await ask(PYTHON_QUESTION);
  check(
    "the chat goes on normally after a rejection",
    researched(after) && listed(after.answer).length > 0 && factsProblem(after) === "",
    factsProblem(after),
  );

  // ---------------------------------------------------------------- 9
  section("9. Handle unavailable LLM providers");
  await connect();
  await expectFaults(async () => {
    router.down = true;
    const down = await ask(PYTHON_QUESTION);
    check(
      "provider down (503): a clear message, no invented answer",
      down.phase === "failed" && /busy or unavailable/.test(down.answer) && !listed(down.answer).length,
      down.answer.slice(0, 160),
    );
    await axe("assistant after a provider failure");
    await evaluate(`document.querySelector('header a[href="/opportunities"]').click()`);
    check(
      "browsing still works while the provider is down",
      await waitFor(
        `location.pathname === "/opportunities" && document.querySelectorAll("main article").length === ${DATA.length}`,
      ),
    );
    router.down = false;
    await evaluate(`document.querySelector('header a[href="/assistant"]').click()`);
    await waitFor(`!!document.querySelector("#ns-input")`);
    const back = await ask(PYTHON_QUESTION);
    check(
      "provider back: the next question works, with no reload",
      back.phase === "done" && same(listed(back.answer), ids(PYTHON)),
      `${back.phase}: ${back.answer.slice(0, 80)}`,
    );

    const network = (offline) =>
      page.send("Network.emulateNetworkConditions", {
        offline,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1,
      });
    await network(true);
    const offline = await ask(PYTHON_QUESTION);
    check(
      "visitor offline: the turn ends with a connection message",
      offline.phase === "failed" && /connect/i.test(offline.answer),
      offline.answer.slice(0, 160),
    );
    await network(false);
    const online = await ask(PYTHON_QUESTION);
    check("visitor online again: works", online.phase === "done" && listed(online.answer).length > 0);

    await page.send("Network.setBlockedURLs", { urls: ["*/runtime/index.js*"] });
    await goto(`${base}/assistant`);
    const unavailable = await waitFor(
      `document.querySelector('[data-testid="assistant-status"]')?.dataset.phase === "boot_failed"`,
      15000,
    );
    check(
      "the runtime does not load: the page says so and offers browsing",
      unavailable &&
        (await evaluate(
          `!!document.querySelector('main [role="alert"]') && !!document.querySelector('main a[href="/opportunities"]')`,
        )),
      await phase(),
    );
    await axe("assistant unavailable");
    await page.send("Network.setBlockedURLs", { urls: [] });
  });

  // ---------------------------------------------------------------- 10
  section("10. Handle invalid input and missing data");
  await connect();
  const idle = router.log.length;
  await evaluate(`document.querySelector("#ns-input").focus()`);
  await page.type("   ");
  await page.key("Enter");
  await sleep(500);
  check(
    "a blank message sends nothing",
    router.log.length === idle && (await phase()) === "ready",
    await phase(),
  );
  await evaluate(`document.querySelector("#ns-input").value = ""`);
  const hostile = await ask(
    "<img src=x onerror=window.__x=1> **Raadi** koorsooyin python bilaash ah \u{1F642}",
  );
  check(
    "HTML, Markdown, Somali text and emoji stay text, and the turn works",
    hostile.phase === "done" &&
      listed(hostile.answer).length > 0 &&
      (await evaluate(
        `window.__x === undefined && !document.querySelector("#ns-msgs .ns-msg.user img") && document.querySelector("#ns-msgs").innerText.includes("Raadi")`,
      )),
    hostile.answer.slice(0, 80),
  );
  for (const [url, expected] of [
    ["/opportunities/not-in-the-data", "Opportunity not found"],
    ["/opportunities/..%2F..%2Fetc", "Opportunity not found"],
    ["/no-such-page", "Page not found"],
  ]) {
    // Cloudflare Pages (T15) refuses an encoded "../" itself with 400 before the site runs;
    // that is accepted for this address only. Any other answer must be the site's own page.
    const status = (await fetch(base + url, { redirect: "manual" })).status;
    if (url.includes("%2F..") && status === 400) {
      check(`${url}: refused by the host (400), the site never runs`, true);
      continue;
    }
    await open(url);
    check(`${url}: "${expected}"`, (await heading()) === expected, `${status} ${await heading()}`);
  }
  await open("/opportunities?category=bogus&cost=%00&eligibility=__proto__&sort=drop");
  check("bad filters in the address are ignored", (await cardIds()).length === DATA.length);
  await evaluate(`localStorage.setItem("son:saved:v1", "{broken")`);
  await open("/saved");
  check("a damaged saved list is treated as empty", /Nothing saved yet/.test(await mainText()));
  await open("/opportunities/the-odin-project");
  check(
    "facts the provider does not publish are called not stated",
    /Deadline not stated/.test(await mainText()) && /Eligibility not stated/.test(await mainText()),
  );

  const DATA_PATH = "/data/opportunities.json";
  await expectFaults(async () => {
    for (const [name, route] of [
      ["HTTP 500", { type: "text/plain", body: "oops", status: 500 }],
      ["not JSON", { type: "application/json", body: "<!doctype html>" }],
      ["of the wrong shape", { type: "application/json", body: '{"schemaVersion":1}' }],
    ]) {
      await page.serve({ [DATA_PATH]: route });
      await open("/opportunities");
      const alerted = await waitFor(
        `/could not load/.test(document.querySelector('main [role="alert"]')?.textContent || "")`,
      );
      check(
        `data file ${name}: an error with Try again, and no records`,
        alerted && (await cardIds()).length === 0,
      );
    }
    await axe("opportunities, data unavailable");
    await connect();
    const state = await phase();
    const blind = state === "ready" ? await ask(PYTHON_QUESTION) : null;
    check(
      "assistant without data: never an invented record",
      !blind || (!listed(blind.answer).length && !blind.links.length),
      blind ? `${blind.phase}: ${blind.answer.slice(0, 140)}` : state,
    );
    await page.serve({});
    await open("/opportunities");
    check("data back: the records return", (await cardIds()).length === DATA.length);
  });

  // ---------------------------------------------------------------- whole site
  section("Every internal link");
  const queue = ["/"];
  const seen = new Map();
  const broken = [];
  while (queue.length) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    if (url.includes("#")) await goto("about:blank"); // a new #place alone loads no page
    await open(url);
    seen.set(url, await heading());
    if (!seen.get(url) || /not found|went wrong/i.test(seen.get(url))) broken.push(url);
    const { links, target } = await evaluate(`({
      links: [...document.querySelectorAll("a[href]")].filter((a) => a.origin === location.origin).map((a) => a.pathname + a.search + a.hash),
      target: !location.hash || !!document.getElementById(location.hash.slice(1)) })`);
    if (!target) broken.push(`${url} (no such place on the page)`);
    for (const link of links) if (!seen.has(link)) queue.push(link);
  }
  check(
    `no broken link (${seen.size} addresses followed from the home page)`,
    broken.length === 0,
    J(broken),
  );
  check(
    "every opportunity can be reached by links",
    DATA.every((r) => seen.has(`/opportunities/${r.id}`)),
  );

  section("No sideways scrolling, 320 to 1920 px");
  const PATHS = [...seen.keys()].filter((u) => !/[?#]/.test(u)).concat("/no-such-page");
  for (const width of [320, 360, 390, 768, 1024, 1280, 1920]) {
    await page.viewport(width, 800, width < 1024);
    const wide = [];
    for (const url of PATHS) {
      await open(url);
      const extra = await overflow();
      if (extra > 0) wide.push(`${url} +${extra}px`);
    }
    check(`${width} px: ${PATHS.length} pages fit`, wide.length === 0, wide.join(", "));
  }
  await page.viewport(320, 640, true);
  await connect();
  await ask("Compare three courses.");
  check("320 px: the assistant with a long answer fits", (await overflow()) <= 0, `${await overflow()} px`);
  await send(SAVE_REQUEST);
  await approvalOpen();
  const box = await evaluate(
    `(() => { const b = document.querySelector("dialog[open]").getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom, document.documentElement.clientWidth, innerHeight].map(Math.round); })()`,
  );
  check(
    "320 px: the approval dialog fits the screen",
    box[0] >= 0 && box[1] <= box[4] && box[2] >= 0 && box[3] <= box[5],
    `left, right, top, bottom, width, height: ${J(box)}`,
  );
  await clickButton("Don't save", "dialog[open]");
  await finished();
  await page.viewport(1280, 900);

  // ---------------------------------------------------------------- live
  if (live) {
    section("The research journeys on a real model (--live)");
    const envFile = path.join(root, ".env.local");
    if (!process.env.LLM_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
    const key = process.env.LLM_API_KEY || "";
    if (!key) check("a real key is available (LLM_API_KEY or .env.local)", false, "Blocked: no key");
    else {
      const setup = {
        url: process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1",
        model: process.env.LLM_MODEL || "openai/gpt-4o-mini",
        key,
      };
      for (const [question, expected] of [
        [PYTHON_QUESTION, /CS50|freeCodeCamp/i],
        ["Which scholarships can Somali applicants apply for?", /Chevening/i],
        ["Compare three free online courses for me.", /CS50|Elements of AI|OpenCourseWare/i],
        ["Tell me about CS50x.", /Harvard/i],
      ]) {
        await connect(setup);
        const real = await ask(question);
        check(
          `"${question}": delegated, answered from real records, no unknown link`,
          real.phase === "done" &&
            real.agents.includes("opportunity_researcher") &&
            expected.test(real.answer) &&
            factsProblem(real) === "",
          factsProblem(real) || real.answer.slice(0, 200),
        );
      }
    }
  }

  // ---------------------------------------------------------------- console
  section("Console, promises and security policy, over the whole run");
  check(
    "no exception and no unhandled promise rejection",
    exceptions.length === 0,
    exceptions.slice(0, 3).join(" | "),
  );
  // The runtime asks each router for an optional agent-manifest.json and model list, and the
  // test router has neither. Chrome logs each 404 twice: with its address, and once more
  // without one. Any other 404 still shows here by its address.
  const optional = new RegExp(
    `^HTTP 404 ${new URL(router.url("x")).origin}/.*(agent-manifest\\.json|/models)$`,
  );
  const problems = page.problems.filter((p) => !optional.test(p) && !/^log\.error: .*status of 404/.test(p));
  check(
    "no console error, warning or failed request",
    problems.length === 0,
    problems.slice(0, 5).join(" | "),
  );
  check("no Content-Security-Policy violation", policy.length === 0, policy.slice(0, 3).join(" | "));
  const hosts = new Set(sent.filter((u) => /^https?:/.test(u)).map((u) => new URL(u).host));
  const allowed = [new URL(base).host, new URL(router.url("x")).host];
  if (live) allowed.push(new URL(process.env.LLM_BASE_URL || "https://openrouter.ai").host);
  check(
    "the browser contacted only this site and the chosen AI provider",
    [...hosts].every((h) => allowed.includes(h)),
    J([...hosts]),
  );
} catch (error) {
  check("the script ran to the end", false, error.stack?.split("\n").slice(0, 4).join(" "));
} finally {
  await evaluate("localStorage.clear(); sessionStorage.clear()").catch(() => {});
  page.close();
  await router.close();
  await site.close();
}
process.exit(finish());
