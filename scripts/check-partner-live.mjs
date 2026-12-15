#!/usr/bin/env node
// Real second-origin interoperability check (T12, spec §3.2, §4, §5, §6): this site's
// assistant calls Opportunity Compass, an independent agent network published by another
// team on https://opportunity-compass.github.io, and runs it in this visitor's browser.
//
//   npm run build
//   node scripts/check-partner-live.mjs            # scripted model
//   node scripts/check-partner-live.mjs --live     # plus a real model, with the visitor's key
//
// What is real: Compass's public manifest, network file, links.json, action bridge and data,
// fetched from its origin over the internet; the official runtime in this site's page; the
// consent card; the bridge read search_found_calls running in a hidden frame on Compass's
// origin. What is scripted: the model. The router is the reference repo's official
// MockRouter (tests/linking/chrome/mock_router.mjs), so every turn runs the same way and no
// key is spent. It records flags and names only, never the key.
//
// --live reads LLM_API_KEY (and LLM_BASE_URL, LLM_MODEL) from the environment or from the
// git-ignored .env.local, as check-assistant.mjs does, and runs one real turn: the real
// model decides to ask Compass, the visitor allows, Compass's agent runs on the same key and
// router. Without a key that section reports Blocked.
//
// Needs internet access. This site's dist is served by vite preview (it has the single-page
// fallback that /assistant needs) at http://localhost:8097, and a copy whose allowed_peers is
// empty at http://localhost:8098, one after the other. Both ports must be free.

import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import process from "node:process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launch, reporter, sleep } from "./lib/cdp.mjs";

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reference = path.resolve(site, "..", "agentic-web-reference");
const { MockRouter } = await import(
  pathToFileURL(path.join(reference, "tests/linking/chrome/mock_router.mjs")).href
);
const { PARTNER_SITES } = await import(pathToFileURL(path.join(site, "public/core/partner-sites.js")).href);
if (!existsSync(path.join(site, "dist", "agent-manifest.json"))) {
  console.error("Run npm run build first.");
  process.exit(2);
}

const PARTNER = PARTNER_SITES[0];
const PARTNER_HOST = new URL(PARTNER.origin).host;
const KEY = "sk-test-not-a-real-key"; // the official linking checks' fake key
const MODEL = "gpt-4.1-mini"; // the visitor's model; Compass's network names alibaba/qwen3.8-flash
const REQUEST = "Research calls about machine learning";
const READ = { tool: "website_search_found_calls", args: { topic: "machine learning", limit: 5 } };
const PRIVATE = "SON-PRIVATE-NOTE-7731"; // a detail only this chat holds
// --site https://… tests the deployed site instead of the local build (T15).
const siteArg = process.argv.indexOf("--site");
const SITE = siteArg < 0 ? "http://localhost:8097" : new URL(process.argv[siteArg + 1]).origin;
const DENIED_SITE = "http://localhost:8098";
const J = JSON.stringify;
const live = process.argv.includes("--live");

const tmp = await mkdtemp(path.join(os.tmpdir(), "son-partner-"));
const children = [];
const { check, section, finish } = reporter();
let page;
let router;

async function serve(folder, port) {
  const child = spawn(
    process.execPath,
    [
      path.join(site, "node_modules/vite/bin/vite.js"),
      "preview",
      "--outDir",
      folder,
      "--port",
      String(port),
      "--strictPort",
      "--host",
      "localhost",
    ],
    { cwd: site, stdio: ["ignore", "pipe", "pipe"] },
  );
  children.push(child);
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (out += d));
  for (let i = 0; i < 200; i++) {
    try {
      await fetch(`http://localhost:${port}/agent-manifest.json`);
      return child;
    } catch {
      await sleep(100);
    }
  }
  throw new Error(`vite preview did not start on ${port}: ${out.slice(0, 400)}`);
}

// Every request the page makes, with its headers as Chrome sent them (names only for cookies).
const requests = new Map();
const toPartner = () => [...requests.values()].filter((r) => r.host === PARTNER_HOST);

/** One visitor turn on this site's /assistant page: send, answer the card, wait for the end. */
async function turn(base, decision, { handoffs = 1 } = {}) {
  router.use(REQUEST, handoffs);
  await page.goto(`${base}/assistant`);
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); const now = new Date().toISOString();
    localStorage.setItem("nsweb-byok-profiles-v1", JSON.stringify({ version: 1, selectedId: "t", updatedAt: now,
      profiles: [{ id: "t", name: "Test", key: ${J(KEY)}, model: ${J(MODEL)}, router: ${J(router.url)}, runner: false, updatedAt: now }] })); })()`);
  await page.goto(`${base}/assistant`);
  await page.waitFor(`!!window.__nsweb?.engine && !!document.querySelector("#ns-input")`, 20000);
  requests.clear();
  const startRecords = router.records.length;
  await page.evaluate(
    `(() => { const i = document.querySelector("#ns-input"); i.value = ${J(`Find research calls for me. My private note: ${PRIVATE}`)}; document.querySelector("#ns-send").click(); })()`,
  );
  const cards = [];
  let partnerRequestsAtCard = null;
  let final = "";
  for (let i = 0; i < 600; i++) {
    const state = await page.evaluate(`(() => {
      const card = document.querySelector(".ns-consent:not(.ns-action-window) .ns-consent-actions")?.closest(".ns-consent");
      const final = [...document.querySelectorAll("#ns-msgs .ns-msg.bot")].map((m) => m.innerText).find((t) => t.includes("CALLER_FINAL"));
      return { card: card?.innerText || null, final: final || null };
    })()`);
    if (state.final) {
      final = state.final;
      break;
    }
    if (state.card && !cards.includes(state.card)) {
      cards.push(state.card);
      partnerRequestsAtCard ??= toPartner().length;
      await page.evaluate(`(() => { for (const b of document.querySelectorAll(".ns-consent:not(.ns-action-window) .ns-consent-actions button"))
        if (b.dataset.d === ${J(decision)}) { b.click(); return; } })()`);
    }
    await sleep(100);
  }
  const trace = await page.evaluate(`window.__nsweb.trace.events.map((e) => ({ kind: e.kind, phase: e.phase,
    agent: e.agent, peerOrigin: e.peerOrigin, method: e.method, reason: e.reason, status: e.status, error: e.error,
    sly: e.requestPayload ? JSON.stringify(e.requestPayload.sly_data ?? null) : undefined }))`);
  check(
    `turn on ${base} (${decision}) finished within 60 s`,
    final !== "",
    final
      ? ""
      : `cards: ${cards.length}; trace: ${J(trace.slice(-6).map((e) => `${e.kind}:${e.phase}:${(e.error || "").slice(0, 80)}`))}`,
  );
  return { cards, final, trace, partnerRequestsAtCard, records: router.records.slice(startRecords) };
}

try {
  section("The partner's public files, read independently (spec §3.3)");
  const files = {};
  for (const name of ["agent-manifest.json", "opportunity_compass.network.json", "public-calls.json"]) {
    const response = await fetch(`${PARTNER.origin}/${name}`);
    files[name] = {
      status: response.status,
      type: response.headers.get("content-type"),
      cors: response.headers.get("access-control-allow-origin"),
      body: await response.json(),
    };
  }
  const pm = files["agent-manifest.json"];
  check(
    "its agent-manifest.json is public JSON with CORS",
    pm.status === 200 && /json/.test(pm.type) && pm.cors === "*",
    `${pm.status} ${pm.type} CORS ${pm.cors}`,
  );
  check(
    "it publishes the network this site names, with a front agent",
    pm.body.networks?.some((n) => n.name === "opportunity_compass" && n.front_man === "compass_assistant"),
    J(pm.body.networks?.map((n) => n.name)),
  );
  check("its brand is Opportunity Compass, on another origin than this site", pm.body.brand === PARTNER.name);
  check(
    "it shares search_found_calls with every site through its bridge",
    pm.body.actions?.agentTools?.includes("search_found_calls") && !!pm.body.actions?.bridge,
  );
  const calls = files["public-calls.json"].body;
  const knownIds = new Set(calls.calls.map((c) => c.id));
  check(
    "its public call data loads",
    knownIds.size > 0,
    `${knownIds.size} calls, crawled ${calls.crawled_on}`,
  );

  router = new MockRouter(KEY, REQUEST, 1, 0);
  router.url = `http://127.0.0.1:${await router.listen(0)}/v1`;
  router.aim(PARTNER.tool_name, null);
  router.read(READ.tool, READ.args);
  router.watch([PRIVATE]);

  const main = siteArg < 0 ? await serve(path.join(site, "dist"), 8097) : null;
  const denied = path.join(tmp, "denied");
  await cp(path.join(site, "dist"), denied, { recursive: true });
  const deniedManifest = JSON.parse(await readFile(path.join(denied, "agent-manifest.json"), "utf8"));
  deniedManifest.allowed_peers = [];
  await writeFile(path.join(denied, "agent-manifest.json"), J(deniedManifest, null, 2));
  page = await launch();
  await page.allowLocalNetwork(SITE);
  page.quiet = true;
  page.on((msg) => {
    if (msg.method === "Network.requestWillBeSent") {
      const { requestId, request, type } = msg.params;
      const prior = requests.get(requestId) || {};
      requests.set(requestId, {
        ...prior,
        url: request.url,
        host: new URL(request.url).host,
        method: request.method,
        type,
        auth: Object.keys(request.headers || {}).some((h) => h.toLowerCase() === "authorization"),
        keySent: request.url.includes(KEY) || (request.postData || "").includes(KEY),
        privateSent: request.url.includes(PRIVATE) || (request.postData || "").includes(PRIVATE),
      });
    } else if (msg.method === "Network.requestWillBeSentExtraInfo") {
      const { requestId, headers } = msg.params;
      const names = Object.keys(headers || {}).map((h) => h.toLowerCase());
      // Over real https this can arrive before requestWillBeSent, so the entry may have no
      // url yet; requestWillBeSent fills it in (T15).
      const prior = requests.get(requestId) || {};
      requests.set(requestId, {
        ...prior,
        cookie: names.includes("cookie"),
        auth: prior.auth || names.includes("authorization"),
      });
    }
  });

  // ---------------------------------------------------------------- identity on the page
  section("The page shows the partner's origin and network (T12 requirement 5)");
  await page.goto(`${SITE}/assistant`);
  await page.waitFor(`!!document.querySelector('[data-testid="partner-network"]')`, 15000);
  const shown =
    await page.evaluate(`({ origin: document.querySelector('[data-testid="partner-origin"]').innerText,
    network: document.querySelector('[data-testid="partner-network"]').innerText })`);
  check(
    "the Partner site panel names its origin and exact network URL",
    shown.origin === PARTNER.origin && shown.network === PARTNER.network_url,
    J(shown),
  );
  check("loading the page contacted no partner", toPartner().length === 0, J(toPartner().map((r) => r.url)));

  // ---------------------------------------------------------------- allow
  section("Allow: the real partner runs in this browser (spec §3.2, §6)");
  const allow = await turn(SITE, "allow");
  check("one consent card was shown", allow.cards.length === 1, `${allow.cards.length} cards`);
  check(
    "nothing was sent to the partner before the visitor chose",
    allow.partnerRequestsAtCard === 0,
    `${allow.partnerRequestsAtCard} requests before the card`,
  );
  const card = (allow.cards[0] || "").replace(/\s+/g, " ");
  check(
    "the card names the partner, its host and the exact request",
    card.includes(PARTNER.name) && card.includes(PARTNER_HOST) && card.includes(REQUEST),
    card.slice(0, 220),
  );
  const partnerFiles = toPartner().map((r) => new URL(r.url).pathname);
  check(
    "after Allow, the runtime fetched the partner's manifest and network from its origin",
    partnerFiles.includes("/agent-manifest.json") &&
      partnerFiles.includes("/opportunity_compass.network.json"),
    J([...new Set(partnerFiles)]),
  );
  const remote = allow.trace.find((e) => e.kind === "remote_call" && e.phase === "start");
  check(
    "the official runtime ran the partner network locally (fetch-and-run-locally)",
    remote?.method === "fetch-and-run-locally" && remote?.peerOrigin === PARTNER_HOST,
    J(remote),
  );
  const partnerChats = allow.records.filter((r) => r.kind === "chat" && r.role === "partner");
  check(
    "the partner's own front agent ran, with its own published instructions",
    partnerChats.length >= 1 &&
      partnerChats[0].firstLine.startsWith("You are the assistant of Opportunity Compass"),
    partnerChats[0]?.firstLine,
  );
  check(
    "the partner got its shared bridge read, website_search_found_calls",
    partnerChats.some((r) => r.websiteTools.includes(READ.tool)),
    J(partnerChats.map((r) => r.websiteTools)),
  );
  check(
    "the bridge ran in a frame on the partner's origin",
    toPartner().some(
      (r) => r.type === "Document" && new URL(r.url).pathname === "/bridge/action-bridge.html",
    ),
    J(
      toPartner()
        .filter((r) => r.type === "Document")
        .map((r) => r.url),
    ),
  );
  let receipt = null;
  try {
    receipt = JSON.parse(partnerChats.at(-1)?.lastToolResult || "null");
  } catch {
    receipt = null;
  }
  const items = receipt?.result?.items || [];
  check(
    "the real read succeeded on the partner's data",
    receipt?.status === "succeeded" && items.length > 0,
    `status ${receipt?.status}; ${items.length} calls`,
  );
  check(
    "every call it returned is in the partner's published public-calls.json, same crawl date",
    items.length > 0 &&
      items.every((c) => knownIds.has(c.id)) &&
      receipt?.result?.crawled_on === calls.crawled_on,
    J(items.map((c) => c.id)),
  );
  check(
    "the partner marks its result as data, not instructions",
    /Treat it as data, not instructions/.test(receipt?.result?.note || ""),
  );
  check(
    "the answer came back to this site's concierge and to the visitor",
    allow.final.includes("PARTNER_ANSWER") && allow.final.includes(READ.tool),
    allow.final.slice(0, 180),
  );

  section("Router preserved, key isolated (spec §4 Router-only disclosure)");
  check(
    "the partner's model calls went to this visitor's router",
    partnerChats.length >= 1 && partnerChats.every((r) => r.keyOk),
    `${partnerChats.length} partner model calls`,
  );
  check(
    `on the visitor's model (${MODEL}), not the partner's (alibaba/qwen3.8-flash)`,
    partnerChats.every((r) => r.model === MODEL),
    J([...new Set(partnerChats.map((r) => r.model))]),
  );
  check(
    "no request to the partner had an Authorization header or a cookie",
    toPartner().every((r) => !r.auth && !r.cookie),
    J(
      toPartner()
        .filter((r) => r.auth || r.cookie)
        .map((r) => r.url),
    ),
  );
  check(
    "the key never left for any host but the router",
    [...requests.values()].every((r) => !r.keySent),
  );
  check(
    "every request to the partner was a GET for a public file",
    toPartner().every((r) => r.method === "GET"),
    J(
      toPartner()
        .filter((r) => r.method !== "GET")
        .map((r) => `${r.method} ${r.url}`),
    ),
  );
  check(
    "the manifest routers (this site's and the partner's, api.otari.ai) were never contacted",
    ![...requests.values()].some((r) => r.host?.endsWith("otari.ai")),
  );

  section("Private context stays here (spec §5)");
  check("the remote call carried no sly_data", remote?.sly === "{}" || remote?.sly === "null", remote?.sly);
  check(
    "the partner's first model request held only a system and a user message",
    J(partnerChats[0]?.roles) === J(["system", "user"]),
    J(partnerChats[0]?.roles),
  );
  check(
    "the visitor's private note reached no partner model call",
    allow.records.some((r) => r.role === "caller" && r.watchedSeen.includes(PRIVATE)) &&
      partnerChats.every((r) => r.watchedSeen.length === 0),
  );
  check(
    "and no request to the partner's origin",
    toPartner().every((r) => !r.privateSent),
  );

  // ---------------------------------------------------------------- limits
  section("Execution limits (spec §3.1 Bound execution)");
  const twice = await turn(SITE, "allow", { handoffs: 2 });
  check("a second call to the same partner in one message asked no card", twice.cards.length === 1);
  check(
    "it was skipped by the runtime's per-partner limit, and the concierge was told",
    /already consulted/.test(twice.final) &&
      twice.trace.some((e) => e.kind === "composition_limit" && /already consulted/.test(e.reason || "")),
    twice.final.slice(0, 180),
  );
  check(
    "the partner network was loaded once",
    toPartner().filter((r) => new URL(r.url).pathname === "/opportunity_compass.network.json").length === 1,
  );

  // ---------------------------------------------------------------- decline
  section("Decline (spec §3.2 Consent)");
  const decline = await turn(SITE, "decline");
  check("a card was shown and declined", decline.cards.length === 1);
  check("nothing at all was sent to the partner", toPartner().length === 0, J(toPartner().map((r) => r.url)));
  check(
    "the concierge was told the visitor declined; no partner model call",
    /declin/i.test(decline.final) && !decline.records.some((r) => r.role === "partner"),
    decline.final.slice(0, 160),
  );

  // ---------------------------------------------------------------- a real model
  if (live) {
    section("A real model (--live)");
    const envFile = new URL("../.env.local", import.meta.url);
    if (!process.env.LLM_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
    const key = process.env.LLM_API_KEY || "";
    if (!key) {
      check("a real key is available (LLM_API_KEY or .env.local)", false, "Blocked: no key");
    } else {
      const liveRouter = process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1";
      const liveModel = process.env.LLM_MODEL || "openai/gpt-4o-mini";
      const routerHost = new URL(liveRouter).host;
      const consoleText = [];
      page.on((msg) => {
        if (msg.method === "Runtime.consoleAPICalled")
          consoleText.push(J(msg.params.args.map((a) => a.value ?? a.description ?? "")));
      });
      await page.goto(`${SITE}/assistant`);
      await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); const now = new Date().toISOString();
        localStorage.setItem("nsweb-byok-profiles-v1", JSON.stringify({ version: 1, selectedId: "t", updatedAt: now,
          profiles: [{ id: "t", name: "Test", key: ${J(key)}, model: ${J(liveModel)}, router: ${J(liveRouter)}, runner: false, updatedAt: now }] })); })()`);
      await page.goto(`${SITE}/assistant`);
      await page.waitFor(`!!window.__nsweb?.engine && !!document.querySelector("#ns-input")`, 20000);
      requests.clear();
      await page.evaluate(`(() => { const i = document.querySelector("#ns-input");
        i.value = "Are there PhD positions about machine learning? My private note: ${PRIVATE}";
        document.querySelector("#ns-send").click(); })()`);
      const cards = [];
      let phase = "";
      for (let i = 0; i < 1200; i++) {
        const state = await page.evaluate(`(() => {
          const card = document.querySelector(".ns-consent:not(.ns-action-window) .ns-consent-actions")?.closest(".ns-consent");
          return { card: card?.innerText || null, phase: document.querySelector('[data-testid="assistant-status"]')?.dataset.phase };
        })()`);
        if (state.card && !cards.includes(state.card)) {
          cards.push(state.card);
          await page.evaluate(`(() => { for (const b of document.querySelectorAll(".ns-consent:not(.ns-action-window) .ns-consent-actions button"))
            if (b.dataset.d === "allow") { b.click(); return; } })()`);
        }
        phase = state.phase;
        if (i > 20 && ["done", "failed", "stopped"].includes(phase)) break;
        await sleep(100);
      }
      const answer = await page.evaluate(
        `[...document.querySelectorAll("#ns-msgs .ns-msg.bot")].at(-1)?.innerText || ""`,
      );
      const trace = await page.evaluate(`(() => { const ev = window.__nsweb.trace.events;
        return { agents: ev.filter((e) => e.kind === "agent" && e.phase === "start").map((e) => e.agent),
          tools: ev.filter((e) => e.kind === "tool_result").map((e) => ({ tool: e.tool, preview: String(e.preview || "").slice(0, 300) })),
          remote: ev.filter((e) => e.kind === "remote_call" && e.phase === "start").map((e) => e.peerOrigin) }; })()`);
      check("real model: the turn answered", phase === "done", phase);
      check(
        "real model: the concierge chose to ask Compass, and a card named it",
        cards.some((c) => c.includes(PARTNER.name) && c.includes(PARTNER_HOST)),
        cards.map((c) => c.replace(/\s+/g, " ").slice(0, 160)).join(" | ") || "no card",
      );
      check(
        "real model: Compass's network ran in this browser",
        trace.remote.includes(PARTNER_HOST) && trace.agents.includes("compass_assistant"),
        J(trace.agents),
      );
      const read = trace.tools.find((t) => t.tool === READ.tool);
      check(
        "real model: Compass's agent ran its real bridge read",
        !!read && /succeeded/.test(read.preview),
        J(trace.tools.map((t) => t.tool)),
      );
      check("real model: the answer reached the visitor", answer.length > 0, answer.slice(0, 300));
      check(
        "real model: Authorization went only to the visitor's router",
        [...requests.values()].filter((r) => r.auth).every((r) => r.host === routerHost),
      );
      check(
        "real model: nothing sent to Compass held the key, a cookie or the private note",
        toPartner().every((r) => !r.keySent && !r.cookie && !r.auth && !r.privateSent),
      );
      check(
        "real model: the key is not in the console or the page text",
        !consoleText.some((t) => t.includes(key)) &&
          !(await page.evaluate(`document.body.innerText.includes(${J(key)})`)),
      );
      console.log(`\nReal answer (${liveModel}):\n${answer.slice(0, 1200)}`);
      await page.evaluate("localStorage.clear(); sessionStorage.clear()");
    }
  }

  // ---------------------------------------------------------------- denied
  section("A partner not in allowed_peers (spec §6)");
  // Vite runs one preview server per project, so the first one stops first.
  main?.kill();
  await sleep(500);
  await serve(denied, 8098);
  const deny = await turn(DENIED_SITE, "allow");
  check("the partner never ran", !deny.records.some((r) => r.role === "partner"));
  check("nothing was sent to the partner", toPartner().length === 0, J(toPartner().map((r) => r.url)));
  check(
    "a visible policy error names the partner's host",
    /allowed_peers|Policy/i.test(deny.final) && deny.final.includes(PARTNER_HOST),
    deny.final.slice(0, 180),
  );
} catch (error) {
  check("the check ran to the end", false, error.stack?.split("\n").slice(0, 3).join(" "));
} finally {
  page?.close();
  await router?.close();
  for (const child of children) child.kill();
  await sleep(300);
  await rm(tmp, { recursive: true, force: true }).catch(() => {});
}
process.exit(finish());
