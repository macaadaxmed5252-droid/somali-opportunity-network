#!/usr/bin/env node
// Page-level browser tests for the user interface (T4), in headless Chrome.
//
//   npx vite preview --port 4173 --strictPort   → node scripts/check-pages.mjs http://localhost:4173
//
// Covers every page: content, forms, filters, sorting, keyboard use, loading / empty / error
// states, saved list persistence, the assistant workspace's honest placeholders, heading order,
// mobile overflow, console errors and requests to other origins.

import { readFileSync } from "node:fs";
import { launch, reporter, sleep } from "./lib/cdp.mjs";

const base = (process.argv[2] || "").replace(/\/$/, "");
if (!base) {
  console.error("Usage: node scripts/check-pages.mjs <base-url>");
  process.exit(2);
}
const page = await launch();
const { check, section, finish } = reporter();
const { evaluate, waitFor, goto } = page;
const J = JSON.stringify;
// Page behaviour is tested against the fixed demonstration fixture, served in place of the
// live data file; the live dataset is checked at the end.
const DEMO_DATA = readFileSync(new URL("../tests/fixtures/demo-opportunities.json", import.meta.url), "utf8");
await page.serve({ "/data/opportunities.json": { type: "application/json", body: DEMO_DATA } });

const h1 = () => evaluate(`document.querySelector("main h1")?.textContent.trim()`);
const resultsHeading = () =>
  evaluate(`document.querySelector('section[aria-label="Results"] h2')?.textContent.trim() || null`);
const cardTitles = () =>
  evaluate(
    `[...document.querySelectorAll("main article h2, main article h3")].map(h => h.textContent.trim())`,
  );
const click = (selector, text) =>
  evaluate(`(() => { const el = [...document.querySelectorAll(${J(selector)})].find(e => e.checkVisibility() && ${text ? `e.textContent.includes(${J(text)})` : "true"});
    if (!el) throw new Error("not found: " + ${J(`${selector} ${text || ""}`)}); el.click(); return true; })()`);
const setSelect = (label, value) =>
  evaluate(`(() => { const l = [...document.querySelectorAll("label")].find(l => l.textContent.trim() === ${J(label)});
    const s = document.getElementById(l.htmlFor); s.value = ${J(value)}; s.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
// Waits until the URL matches, the page has re-rendered for it (the controls show the URL's
// values; the router updates the URL before React renders) and the results have finished
// updating (aria-busy="false").
const settle = (search) =>
  waitFor(`(() => {
    if (location.search !== ${J(search)}) return false;
    const p = new URLSearchParams(location.search);
    const [eligibility, cost, sort] = [...document.querySelectorAll("main select")].map(s => s.value);
    const category = document.querySelector('main input[type="radio"]:checked')?.value;
    return eligibility === (p.get("eligibility") || "") && cost === (p.get("cost") || "") &&
      sort === (p.get("sort") || "relevance") && category === (p.get("category") || "") &&
      document.querySelector('section[aria-label="Results"]')?.getAttribute("aria-busy") === "false";
  })()`);
const loadPage = async (path) => {
  await goto(base + path);
  await waitFor(
    `!!document.querySelector("main h1") && ![...document.querySelectorAll('[role="status"]')].some(e => /^Loading/.test(e.textContent.trim()))`,
  );
};
const headingOrder = () =>
  evaluate(`(() => { const hs = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(h => h.checkVisibility());
    let prev = 0; const skips = [];
    for (const h of hs) { const l = +h.tagName[1]; if (prev && l > prev + 1) skips.push(h.tagName + " " + h.textContent.trim()); prev = l; }
    return { h1: hs.filter(h => h.tagName === "H1").length, first: hs[0]?.tagName, skips }; })()`);
const PAGES = [
  "/",
  "/opportunities",
  "/opportunities/demo-undergraduate-scholarship",
  "/assistant",
  "/saved",
  "/how-it-works",
  "/about",
];

await page.viewport(1280, 900);
await page.send("Network.setCacheDisabled", { cacheDisabled: true });
await goto(base + "/");
await evaluate("localStorage.clear()");

// ---------------------------------------------------------------- Landing
section("Landing page");
await loadPage("/");
const home = await evaluate(`({
  sections: [...document.querySelectorAll("main h2")].map(h => h.textContent.trim()),
  search: !!document.querySelector('main [role="search"] input[type="search"]'),
  categories: [...document.querySelectorAll('main a[href^="/opportunities?category="]')].length,
  featured: document.querySelectorAll("main article").length,
  demoBadges: [...document.querySelectorAll("main article")].filter(a => a.textContent.includes("Demonstration")).length,
  demoNotice: document.body.textContent.includes("They are not real opportunities"),
  footerNav: document.querySelectorAll('footer nav[aria-label="Footer"] a').length,
})`);
check(
  "value proposition, search, categories, agents, trust sections",
  home.search &&
    home.categories === 4 &&
    [
      "Browse by category",
      "Featured opportunities",
      "An assistant built on the open agentic web",
      "Why you can trust what you read here",
    ].every((s) => home.sections.includes(s)),
  home.sections.join(" | "),
);
check(
  "featured section uses labelled demonstration content",
  home.featured === 3 && home.demoBadges === 3 && home.demoNotice,
  `${home.demoBadges}/${home.featured} cards marked`,
);
check("footer navigation", home.footerNav >= 10, `${home.footerNav} links`);
await evaluate(`document.querySelector('main [role="search"] input').focus()`);
await page.type("python");
await page.key("Enter");
await waitFor(
  `location.pathname === "/opportunities" && !!document.querySelector('section[aria-label="Results"] h2')`,
);
check(
  "hero search → discovery with the query",
  (await evaluate("location.search")) === "?q=python" && (await resultsHeading())?.startsWith("1 of 6"),
  await resultsHeading(),
);
await loadPage("/");
await click('main a[href="/opportunities?category=scholarship"]');
await waitFor(`!!document.querySelector('section[aria-label="Results"] h2')`);
const catState = await evaluate(
  `[...document.querySelectorAll('input[type="radio"]')].find(r => r.checked)?.parentElement.textContent.trim()`,
);
check(
  "category card → filtered discovery",
  catState === "Scholarships" && (await resultsHeading())?.startsWith("2 of 6"),
  `${catState}: ${await resultsHeading()}`,
);

// ---------------------------------------------------------------- Discovery
section("Discovery page");
await loadPage("/opportunities");
check(
  "all records listed",
  (await resultsHeading()) === "6 opportunities" && (await cardTitles()).length === 6,
);
await evaluate(`document.querySelector('main [role="search"] input').focus()`);
await page.type("zzqx");
await page.key("Enter");
await waitFor(`document.body.textContent.includes("No opportunities match")`);
check(
  "no match → empty state",
  (await resultsHeading())?.startsWith("0 of 6") &&
    (await evaluate(`document.body.textContent.includes("No opportunities match")`)),
);
await click("main button", "Clear search and filters");
await waitFor(
  `location.search === "" && document.querySelector('section[aria-label="Results"] h2')?.textContent.trim() === "6 opportunities"`,
);
check(
  "clear filters → full list, field emptied",
  (await resultsHeading()) === "6 opportunities" &&
    (await evaluate(`document.querySelector('main [role="search"] input').value`)) === "",
);
await evaluate(`document.querySelector('input[type="radio"]:checked').focus()`);
await page.key("ArrowRight");
await waitFor(
  `location.search === "?category=scholarship" && document.querySelector('section[aria-label="Results"] h2')?.textContent.startsWith("2 of 6")`,
);
check(
  "keyboard: arrow key moves the category choice",
  (await resultsHeading())?.startsWith("2 of 6"),
  `${await evaluate("location.search")}`,
);
await click("main label", "All categories");
await settle("");
await setSelect("Applicants from Somalia", "not_stated");
await settle("?eligibility=not_stated");
check(
  "eligibility filter",
  J(await cardTitles()) === J(["Example Python for Beginners"]),
  (await cardTitles()).join(", "),
);
await setSelect("Applicants from Somalia", "");
await setSelect("Cost", "no_cost");
await settle("?cost=no_cost");
check(
  "cost filter hides partly funded",
  !(await cardTitles()).includes("Example Master's Scholarship") && (await cardTitles()).length === 5,
);
await setSelect("Cost", "");
await setSelect("Sort by", "deadline");
await settle("?sort=deadline");
const sorted = await cardTitles();
check(
  "sort by deadline (soonest open first)",
  sorted[0] === "Example Master's Scholarship" && sorted[1] === "Example Cloud Skills Bootcamp",
  sorted.slice(0, 3).join(", "),
);
await setSelect("Sort by", "title");
await settle("?sort=title");
const byTitle = await cardTitles();
check("sort by title", J(byTitle) === J([...byTitle].sort((a, b) => a.localeCompare(b, "en"))));
await page.reload();
await waitFor(
  `document.querySelector('section[aria-label="Results"] h2')?.textContent.trim() === "6 opportunities"`,
);
check(
  "filters survive reload (kept in the URL)",
  (await evaluate(`[...document.querySelectorAll("select")].find(s => s.value === "title") !== undefined`)) &&
    J(await cardTitles()) === J(byTitle),
);
await goto(base + "/opportunities?category=hacking&sort=%3Cscript%3E&q=" + "x".repeat(300));
await waitFor(`!!document.querySelector('section[aria-label="Results"] h2')`);
check(
  "invalid URL parameters are ignored",
  (await evaluate(
    `document.querySelector('input[type="radio"]:checked').parentElement.textContent.trim()`,
  )) === "All categories" &&
    (await evaluate(`document.querySelector('main [role="search"] input').value.length`)) === 100,
);

// Loading state: slow network, fresh document.
await page.send("Network.emulateNetworkConditions", {
  offline: false,
  latency: 700,
  downloadThroughput: -1,
  uploadThroughput: -1,
});
await page.send("Page.navigate", { url: base + "/opportunities" });
const sawLoading = await waitFor(
  `[...document.querySelectorAll('[role="status"]')].some(e => e.textContent.includes("Loading opportunities"))`,
  15000,
);
await waitFor(
  `document.querySelector('section[aria-label="Results"] h2')?.textContent.trim() === "6 opportunities"`,
  15000,
);
await page.send("Network.emulateNetworkConditions", {
  offline: false,
  latency: 0,
  downloadThroughput: -1,
  uploadThroughput: -1,
});
check("loading state while records download", sawLoading);

// Error state: the records chunk fails, then "Try again" recovers.
page.quiet = true;
await page.send("Network.setBlockedURLs", { urls: ["*opportunities.json*"] });
await goto(base + "/opportunities");
const errShown = await waitFor(
  `document.querySelector('[role="alert"]')?.textContent.includes("Opportunities could not load")`,
);
await page.send("Network.setBlockedURLs", { urls: [] });
await click("main button", "Try again");
const recovered = await waitFor(
  `document.querySelector('section[aria-label="Results"] h2')?.textContent.trim() === "6 opportunities"`,
);
await sleep(200);
page.quiet = false;
check("error state with working retry", errShown && recovered);

// ---------------------------------------------------------------- Detail
section("Opportunity detail page");
await loadPage("/opportunities");
await click('main article a[href="/opportunities/demo-cloud-bootcamp"]');
await waitFor(
  `location.pathname === "/opportunities/demo-cloud-bootcamp" && document.querySelector("main h1")?.textContent.trim() === "Example Cloud Skills Bootcamp"`,
);
await sleep(150);
check(
  "card link → detail, focus on its heading",
  (await evaluate(`document.activeElement?.tagName`)) === "H1" &&
    (await h1()) === "Example Cloud Skills Bootcamp",
);
const detail = await evaluate(`({
  dts: [...document.querySelectorAll("main dt")].map(d => d.textContent.trim()),
  h2s: [...document.querySelectorAll("main h2, main h3")].map(h => h.textContent.trim()),
  text: document.querySelector("main").textContent,
  externalLinks: [...document.querySelectorAll('main a[href^="http"]')].map(a => a.href),
  title: document.title,
})`);
const fields = ["Provider", "Level", "Cost", "Deadline"].every((d) => detail.dts.includes(d));
check(
  "provider, cost, deadline facts",
  fields && detail.text.includes("Example Tech Institute") && detail.text.includes("Closes 20 February 2027"),
  detail.dts.join(", "),
);
check(
  "description, eligibility, country restrictions",
  ["About this opportunity", "Eligibility", "Country restrictions"].every((h) => detail.h2s.includes(h)) &&
    detail.text.includes("Somalia excluded") &&
    detail.text.includes("Somalia is not included"),
);
check(
  "verification status and official source",
  detail.text.includes("Not verified: demonstration record") &&
    detail.h2s.includes("Official source") &&
    detail.text.includes("https://example.org/institute/cloud-bootcamp"),
);
check(
  "no application link for an unverified record; demo addresses not linked",
  !detail.text.includes("Apply on the provider") &&
    detail.text.includes("shown only once the record is verified") &&
    detail.externalLinks.length === 0,
  `${detail.externalLinks.length} external links`,
);
check(
  "tab title is the record title",
  detail.title === "Example Cloud Skills Bootcamp · Somali Opportunity Network",
);
await loadPage("/opportunities/demo-does-not-exist");
check(
  "unknown id → not found",
  (await h1()) === "Opportunity not found" &&
    (await evaluate(`document.body.textContent.includes("We could not find this opportunity")`)),
);
await loadPage("/opportunities/Bad_ID!");
check(
  "malformed id → invalid address message",
  await evaluate(`document.body.textContent.includes("not a valid opportunity address")`),
);
page.quiet = true;
await page.send("Network.setBlockedURLs", { urls: ["*opportunities.json*"] });
await goto(base + "/opportunities/demo-python-beginners");
const detailErr = await waitFor(
  `document.querySelector("main h1")?.textContent.trim() === "This opportunity could not load"`,
);
await page.send("Network.setBlockedURLs", { urls: [] });
await click("main button", "Try again");
const detailOk = await waitFor(
  `document.querySelector("main h1")?.textContent.trim() === "Example Python for Beginners"`,
);
await sleep(200);
page.quiet = false;
check("detail error state with working retry", detailErr && detailOk);

// ---------------------------------------------------------------- Saved
section("Saved opportunities");
await evaluate("localStorage.clear()");
await loadPage("/saved");
check(
  "empty state with a next step",
  await evaluate(
    `document.body.textContent.includes("Nothing saved yet") && !!document.querySelector('main a[href="/opportunities"]')`,
  ),
);
await loadPage("/opportunities");
await evaluate(`document.querySelector('main article button[aria-pressed]').focus()`);
await page.key(" ");
await sleep(100);
const pressed = await evaluate(
  `document.querySelector('main article button[aria-pressed]').getAttribute("aria-pressed") + "|" + document.querySelector('main article button[aria-pressed]').textContent.trim()`,
);
check("keyboard: Space saves, button reports pressed", pressed.startsWith("true|Saved"), pressed);
await click('main article button[aria-pressed="false"]');
await sleep(100);
await click('header nav a[href="/saved"]');
await waitFor(`location.pathname === "/saved" && document.querySelectorAll("main article").length === 2`);
check(
  "saved page lists saved records (newest first)",
  J(await cardTitles()) === J(["Example Master's Scholarship", "Example Undergraduate Scholarship"]),
  (await cardTitles()).join(", "),
);
await page.reload();
await waitFor(`document.querySelectorAll("main article").length === 2`);
check("saved list survives reload", (await cardTitles()).length === 2);
await click("main button", "Clear saved list");
await waitFor(`!!document.querySelector("dialog[open]")`);
await click("dialog[open] button", "Cancel");
await sleep(200);
check(
  "clear → dialog → cancel keeps the list",
  !(await evaluate(`!!document.querySelector("dialog[open]")`)) && (await cardTitles()).length === 2,
);
await click("main button", "Clear saved list");
await waitFor(`!!document.querySelector("dialog[open]")`);
await evaluate(
  `[...document.querySelectorAll("dialog[open] button")].find(b => b.textContent.trim() === "Clear saved list").click()`,
);
await waitFor(`document.body.textContent.includes("Nothing saved yet")`);
await sleep(150);
check(
  "confirm clear → empty state, focus on heading",
  (await evaluate(`document.activeElement?.tagName`)) === "H1" &&
    (await evaluate(`localStorage.getItem("son:saved:v1")`)) === "[]",
);
await evaluate(`localStorage.setItem("son:saved:v1", '{"not":"a list"}')`);
await loadPage("/saved");
check(
  "corrupt stored data → empty list, no crash",
  await evaluate(`document.body.textContent.includes("Nothing saved yet")`),
);
await evaluate(
  `localStorage.setItem("son:saved:v1", JSON.stringify(["demo-python-beginners", "<img src=x onerror=alert(1)>", "demo-removed-record"]))`,
);
await loadPage("/saved");
await waitFor(`document.querySelectorAll("main article").length === 1`);
check(
  "invalid ids dropped; removed records reported",
  (await cardTitles()).length === 1 &&
    (await evaluate(
      `document.body.textContent.includes("1 saved item is no longer listed") && !document.querySelector("main img")`,
    )),
);
await evaluate("localStorage.clear()");

// ---------------------------------------------------------------- Assistant
section("Assistant workspace");
await loadPage("/assistant");
const ws = await evaluate(`({
  panels: [...document.querySelectorAll("main h2")].map(h => h.textContent.trim()),
  log: !!document.querySelector('[role="log"]'),
  textarea: !!document.querySelector("main textarea[id]") && !!document.querySelector('label[for="' + document.querySelector("main textarea").id + '"]'),
  badges: [...document.querySelectorAll("main section span")].filter(s => /^(Not connected yet|Preview)$/.test(s.textContent.trim())).length,
})`);
check(
  "conversation, input, status, results, sources, permissions",
  ws.log &&
    ws.textarea &&
    ["Conversation", "Agent status", "Results", "Sources", "Partner sharing"].every((p) =>
      ws.panels.includes(p),
    ),
  ws.panels.join(" | "),
);
check("every placeholder panel is labelled", ws.badges === 4, `${ws.badges} labels`);
await click("main button", "Send");
await sleep(100);
const empty = await evaluate(
  `({ invalid: document.querySelector("main textarea").getAttribute("aria-invalid"), msg: document.querySelector("main textarea").getAttribute("aria-describedby")?.split(" ").map(id => document.getElementById(id)?.textContent).join(" ") })`,
);
check(
  "empty message → error tied to the field",
  empty.invalid === "true" && empty.msg.includes("Write a message first."),
  empty.msg,
);
await evaluate(`document.querySelector("main textarea").focus()`);
await page.type("first line");
await page.key("Enter", { shift: true });
await page.type("second line");
const multi = await evaluate(`document.querySelector("main textarea").value`);
check("Shift+Enter adds a new line", multi === "first line\nsecond line", J(multi));
await evaluate(
  `(() => { const t = document.querySelector("main textarea"); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; set.call(t, ""); t.dispatchEvent(new Event("input", { bubbles: true })); })()`,
);
await page.type("python course");
await page.key("Enter");
await sleep(150);
const convo =
  await evaluate(`({ items: [...document.querySelectorAll('[role="log"] li')].map(li => li.textContent.trim()), value: document.querySelector("main textarea").value,
  link: document.querySelector('[role="log"] a')?.getAttribute("href") })`);
check(
  "Enter sends: message shown, field cleared",
  convo.items.length === 2 && convo.items[0].endsWith("python course") && convo.value === "",
);
check(
  "reply is a labelled site notice, not a simulated AI answer",
  convo.items[1].startsWith("Site notice, not an assistant reply") && convo.items[1].includes("Not sent"),
);
await click('[role="log"] a');
await waitFor(
  `location.pathname === "/opportunities" && !!document.querySelector('section[aria-label="Results"] h2')`,
);
check(
  "notice link searches the opportunities",
  convo.link === "/opportunities?q=python%20course" && (await resultsHeading())?.startsWith("1 of 6"),
  await resultsHeading(),
);
await page.send("Page.navigate", { url: "about:blank" });
await loadPage("/assistant");
await evaluate(`document.querySelector("main textarea").focus()`);
await page.type("hello");
await page.key("Enter");
await sleep(100);
await click("main button", "Clear conversation");
await sleep(100);
check("clear conversation", (await evaluate(`document.querySelectorAll('[role="log"] li').length`)) === 0);

// ---------------------------------------------------------------- How it works / About
section("How it works and About");
await loadPage("/how-it-works");
const how = await evaluate(
  `({ rows: document.querySelectorAll("main table tbody tr").length, legend: document.querySelectorAll("main dl dt").length, text: document.querySelector("main").textContent })`,
);
check(
  "status table and eligibility legend",
  how.rows === 6 &&
    how.legend === 4 &&
    how.text.includes("Not connected yet") &&
    how.text.includes("Verified"),
);
await loadPage("/about");
check(
  "about sections",
  J(await evaluate(`[...document.querySelectorAll("main h2")].map(h => h.textContent.trim())`)) ===
    J([
      "Why it exists",
      "Who it is for",
      "Principles",
      "The open agentic web",
      "Independent and open source",
    ]),
);

// ---------------------------------------------------------------- All pages, desktop and mobile
section("Every page: headings, overflow at desktop, tablet and mobile");
for (const [w, h, mobile] of [
  [1280, 900, false],
  [768, 1024, true],
  [390, 844, true],
]) {
  await page.viewport(w, h, mobile);
  for (const path of PAGES) {
    await loadPage(path);
    const order = await headingOrder();
    const overflow = await evaluate("document.documentElement.scrollWidth - window.innerWidth");
    check(
      `${w}px ${path}`,
      order.h1 === 1 && order.first === "H1" && order.skips.length === 0 && overflow <= 0,
      `h1=${order.h1}, skips=${order.skips.join("; ") || "none"}, overflow=${overflow}px`,
    );
  }
}

// ---------------------------------------------------------------- Live dataset (T6)
section("Live dataset");
await page.serve({}); // stop serving the fixture: the real file from now on
const LIVE = JSON.parse(readFileSync(new URL("../public/data/opportunities.json", import.meta.url), "utf8"));
await loadPage("/opportunities");
const live = await evaluate(`({
  cards: document.querySelectorAll("main article").length,
  demo: /Demonstration/.test(document.querySelector("main").textContent),
})`);
check(
  "every verified record is listed, with no demonstration labels",
  live.cards === LIVE.records.length && !live.demo,
  J(live),
);
await loadPage("/opportunities?eligibility=confirmed");
const confirmedIds = LIVE.records
  .filter((r) => r.country_restrictions.somalia === "eligible")
  .map((r) => r.id);
const confirmedShown = await evaluate(
  `[...document.querySelectorAll("main article h3 a")].map(a => a.getAttribute("href").split("/").pop()).sort()`,
);
check(
  "'Confirmed for Somalia' lists exactly the records with Somalia evidence",
  J(confirmedShown) === J([...confirmedIds].sort()),
  J(confirmedShown),
);
await loadPage("/opportunities/harvard-cs50x");
const cs50 = await evaluate(`({
  text: document.querySelector("main").textContent,
  certificate: [...document.querySelectorAll("main dt")].find(d => d.textContent.trim() === "Certificate")?.nextElementSibling?.textContent.trim(),
})`);
check(
  "a course shows its certificate cost, confirmed end date and verification date",
  cs50.certificate === "Free certificate" &&
    /Closes 30 June 2027|Closes Jun(e)? 30, 2027/.test(cs50.text) &&
    /Checked against the official source on/.test(cs50.text),
  J({ certificate: cs50.certificate, closes: cs50.text.match(/Closes[^·]{0,30}/)?.[0] }),
);
await loadPage("/opportunities/chevening-scholarships");
const chev = await evaluate(`document.querySelector("main").textContent`);
check(
  "a closed round is shown as closed, with the Somalia evidence and its source",
  /Closed for this round/.test(chev) && /Somalia named/.test(chev) && /Chevening in Somalia/.test(chev),
  chev.match(/Closed[^.]{0,40}/)?.[0],
);

// ---------------------------------------------------------------- Console and network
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

page.close();
process.exit(finish());
