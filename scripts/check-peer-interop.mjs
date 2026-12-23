#!/usr/bin/env node
// Peer interoperability check (T11, spec §3.2, §4, §6): another origin loads this site's
// network and runs it in its own visitor's browser.
//
//   npm run build
//   node scripts/check-peer-interop.mjs
//
// Built from the reference repository's own parts, which are only read:
// - the calling site is the official linking test caller (tests/linking/fixtures/caller_site),
//   copied to a temp folder, pointed at this site's network URL and rebuilt with the
//   official build_network.mjs, with this site's runtime;
// - both sites are served by the official serve_site.mjs; this site's server logs each
//   request's path, Origin, whether Authorization was sent and cookie names (never values);
// - the model is the official scripted router (tests/linking/chrome/mock_router.mjs), which
//   records whether each request carried the fake key, never the key;
// - Chrome cannot reach any real host (the official check's resolver rules).
//
// Sites: this site's dist at http://127.0.0.1:8090 and, for the invalid-network case, a copy
// with a broken network at http://127.0.0.1:8095. Callers on http://localhost:8092-8094 and
// 8096. Ports 8090-8096 must be free.

import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launch, reporter, sleep } from "./lib/cdp.mjs";

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reference = path.resolve(site, "..", "agentic-web-reference");
const skill = path.join(reference, "skills", "agentify-website");
const { MockRouter } = await import(
  pathToFileURL(path.join(reference, "tests/linking/chrome/mock_router.mjs")).href
);
if (!existsSync(path.join(site, "dist", "agent-manifest.json"))) {
  console.error("Run npm run build first.");
  process.exit(2);
}

const KEY = "sk-test-not-a-real-key"; // the official linking checks' fake key
const REQUEST = "Which free Python courses can applicants from Somalia take?";
const NETWORK = "somali_opportunity_network";
const PEER = "http://127.0.0.1:8090";
const BROKEN_PEER = "http://127.0.0.1:8095";
const MODEL = "gpt-4.1-mini"; // the visitor's model; this site's network names alibaba/qwen3.8-flash
const FIXTURE_PARTNER = "http://127.0.0.1:8080/tidewhistle_guesthouse";
const J = JSON.stringify;

const tmp = await mkdtemp(path.join(os.tmpdir(), "son-peer-"));
const children = [];
const { check, section, finish } = reporter();
let page;
let router;

/** Starts the official static server for one folder and waits until it answers. */
async function serve(folder, port, host, log) {
  const args = [
    path.join(skill, "scripts/serve_site.mjs"),
    folder,
    "--port",
    String(port),
    "--open-as",
    host,
  ];
  if (log) args.push("--log", log);
  const child = spawn(process.execPath, args, { stdio: "ignore" });
  children.push(child);
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/agent-manifest.json`);
      return;
    } catch {
      await sleep(100);
    }
  }
  throw new Error(`serve_site.mjs did not start on ${port}`);
}

/** Copies the official caller fixture, points it at a partner URL and builds it officially. */
async function caller(name, partnerUrl, { allowed, label }) {
  const folder = path.join(tmp, name);
  await cp(path.join(reference, "tests/linking/fixtures/caller_site"), folder, { recursive: true });
  await cp(path.join(site, "public/runtime"), path.join(folder, "runtime"), { recursive: true });
  const hoconFile = path.join(folder, "marrow_point_visitor_desk.hocon");
  let hocon = await readFile(hoconFile, "utf8");
  hocon = hocon
    .replaceAll(FIXTURE_PARTNER, partnerUrl)
    .replace('"Tidewhistle Guesthouse"', J(label))
    .replaceAll("call tidewhistle_guesthouse", `call ${new URL(partnerUrl).pathname.slice(1)}`);
  await writeFile(hoconFile, hocon);
  const manifestFile = path.join(folder, "agent-manifest.json");
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  manifest.allowed_peers = [new URL(partnerUrl).origin];
  await writeFile(manifestFile, J(manifest, null, 2));
  const build = await new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [
        path.join(skill, "scripts/build_network.mjs"),
        hoconFile,
        "--manifest",
        manifestFile,
        "--runtime",
        path.join(folder, "runtime"),
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => resolve({ code, out }));
  });
  if (build.code !== 0) throw new Error(`official build of ${name} failed:\n${build.out}`);
  // Served after the build, as the official L7 case does: a calling site whose own policy
  // does not list the partner.
  if (allowed === false) {
    manifest.allowed_peers = [];
    await writeFile(manifestFile, J(manifest, null, 2));
  }
  return { folder, build };
}

const readLog = async (file) =>
  existsSync(file)
    ? (await readFile(file, "utf8"))
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];

/** One visitor turn on a calling site: send, answer the consent card, wait for the answer. */
async function turn(url, decision, logFile) {
  await page.goto(url);
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); const now = new Date().toISOString();
    localStorage.setItem("nsweb-byok-profiles-v1", JSON.stringify({ version: 1, selectedId: "t", updatedAt: now,
      profiles: [{ id: "t", name: "Test", key: ${J(KEY)}, model: ${J(MODEL)}, router: ${J(router.url)}, runner: false, updatedAt: now }] })); })()`);
  await page.goto(url);
  await page.waitFor(`!!window.__nsweb?.engine && !!document.querySelector("#ns-input")`, 15000);
  const startRecords = router.records.length;
  const logBefore = (await readLog(logFile)).length;
  await page.evaluate(
    `(() => { const i = document.querySelector("#ns-input"); i.value = "Ask the partner site for me."; document.querySelector("#ns-send").click(); })()`,
  );
  let card = null;
  let logAtCard = null;
  for (let i = 0; i < 450; i++) {
    const state = await page.evaluate(`(() => {
      const card = document.querySelector(".ns-consent:not(.ns-action-window) .ns-consent-actions")?.closest(".ns-consent");
      const final = [...document.querySelectorAll("#ns-msgs .ns-msg.bot")].map((m) => m.innerText).find((t) => t.includes("CALLER_FINAL"));
      return { card: card?.innerText || null, final: final || null };
    })()`);
    if (state.final) break;
    if (state.card && card === null) {
      card = state.card;
      logAtCard = (await readLog(logFile)).length;
      await page.evaluate(`(() => { for (const b of document.querySelectorAll(".ns-consent:not(.ns-action-window) .ns-consent-actions button"))
        if (b.dataset.d === ${J(decision)}) { b.click(); return; } })()`);
    }
    await sleep(100);
  }
  const final = await page.evaluate(
    `[...document.querySelectorAll("#ns-msgs .ns-msg.bot")].map((m) => m.innerText).find((t) => t.includes("CALLER_FINAL")) || ""`,
  );
  const trace =
    await page.evaluate(`window.__nsweb.trace.events.map((e) => ({ kind: e.kind, phase: e.phase, agent: e.agent,
    peerOrigin: e.peerOrigin, method: e.method, sly: e.requestPayload ? JSON.stringify(e.requestPayload.sly_data ?? null) : undefined,
    status: e.status, error: e.error }))`);
  const log = (await readLog(logFile)).slice(logBefore);
  // A turn that never answered is reported as such, not only through the checks that follow.
  check(
    `turn on ${url} (${decision}) finished within 45 s`,
    final !== "",
    final
      ? ""
      : `card: ${card ? "shown" : "none"}; chat: ${J(await page.evaluate(`[...document.querySelectorAll("#ns-msgs .ns-msg")].slice(-3).map((m) => m.innerText.slice(0, 160))`))}; trace: ${J(trace.slice(-6).map((e) => `${e.kind}:${e.phase}:${e.status || ""}:${(e.error || "").slice(0, 80)}`))}`,
  );
  return { card, final, trace, log, logBefore, logAtCard, records: router.records.slice(startRecords) };
}

try {
  router = new MockRouter(KEY, REQUEST, 1, 0);
  router.url = `http://127.0.0.1:${await router.listen(0)}/v1`;

  // This site, served as built. A copy with an invalid network, for the invalid-network case.
  const peerLog = path.join(tmp, "peer.jsonl");
  await serve(path.join(site, "dist"), 8090, "127.0.0.1", peerLog);
  const broken = path.join(tmp, "broken_peer");
  await cp(path.join(site, "dist"), broken, { recursive: true });
  const brokenFile = path.join(broken, `${NETWORK}.network.json`);
  const brokenNetwork = JSON.parse(await readFile(brokenFile, "utf8"));
  brokenNetwork.tools[0].tools.push("agent_that_does_not_exist");
  await writeFile(brokenFile, J(brokenNetwork));
  const brokenLog = path.join(tmp, "broken.jsonl");
  await serve(broken, 8095, "127.0.0.1", brokenLog);

  const label = "Somali Opportunity Network";
  const ok = await caller("caller_ok", `${PEER}/${NETWORK}`, { label });
  const denied = await caller("caller_denied", `${PEER}/${NETWORK}`, { label, allowed: false });
  const wrong = await caller("caller_wrong", `${PEER}/not_a_published_network`, { label });
  const invalid = await caller("caller_invalid", `${BROKEN_PEER}/${NETWORK}`, { label });
  await serve(ok.folder, 8092, "localhost");
  await serve(denied.folder, 8093, "localhost");
  await serve(wrong.folder, 8094, "localhost");
  await serve(invalid.folder, 8096, "localhost");

  page = await launch({
    args: [
      "--proxy-server=http://127.0.0.1:9",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE ::1",
    ],
  });
  page.quiet = true;
  const sent = [];
  page.on((msg) => {
    if (msg.method !== "Network.requestWillBeSent") return;
    const h = msg.params.request.headers || {};
    const auth = Object.entries(h).find(([k]) => k.toLowerCase() === "authorization")?.[1] || "";
    sent.push({ url: msg.params.request.url, auth: !!auth, keyInUrl: msg.params.request.url.includes(KEY) });
  });

  section("Setup, from official parts");
  check(
    "the calling site was rebuilt with the official build_network.mjs",
    ok.build.code === 0,
    ok.build.out.split("\n").find((l) => l.startsWith("OK")) || "",
  );
  check(
    "the calling site names this site's exact network URL",
    (await readFile(path.join(ok.folder, "marrow_point_visitor_desk.network.json"), "utf8")).includes(
      `${PEER}/${NETWORK}`,
    ),
  );

  // ---------------------------------------------------------------- allow
  section("Second origin loads this network after approval and runs it locally (spec §3.2, §6)");
  const allow = await turn("http://localhost:8092/", "allow", peerLog);
  check(
    "a consent card appears before any contact",
    !!allow.card && allow.logAtCard === allow.logBefore,
    `requests to this site before the answer: ${(allow.logAtCard ?? 0) - allow.logBefore}`,
  );
  check(
    "the card names this site's host, its label and the request",
    !!allow.card &&
      allow.card.includes("127.0.0.1:8090") &&
      allow.card.includes(label) &&
      allow.card.includes(REQUEST),
    (allow.card || "").replace(/\s+/g, " ").slice(0, 200),
  );
  check(
    "the partner (this network) answered and the answer reached the calling site",
    allow.final.includes("PARTNER_ANSWER"),
    allow.final.slice(0, 160),
  );
  const remote = allow.trace.find((e) => e.kind === "remote_call" && e.phase === "start");
  check(
    "the runtime fetched the network and ran it in the caller's browser",
    remote?.method === "fetch-and-run-locally" && remote?.peerOrigin === "127.0.0.1:8090",
    J(remote),
  );
  check(
    "this site's front agent ran inside the calling page",
    allow.trace.some((e) => e.kind === "agent" && e.phase === "start" && e.agent === "opportunity_concierge"),
  );
  const paths = [...new Set(allow.log.map((l) => l.path))];
  // Since 2026-12-23 the bridge shares four catalogue reads (bridge/bridge-actions.js), so
  // its hidden frame on this site's origin also loads the code they run (site-actions.js and
  // core/) and the public data file. Nothing else: never a page, the page script or the app.
  const allowedPath = (p) =>
    ["/agent-manifest.json", `/${NETWORK}.network.json`, "/links.json"].includes(p) ||
    p.startsWith("/bridge/") ||
    p.startsWith("/runtime/") ||
    p === "/site-actions.js" ||
    /^\/core\/[a-z-]+\.js$/.test(p) ||
    p === "/data/opportunities.json";
  check(
    "this site served only its public agent files, bridge, runtime and the shared reads' code and data",
    paths.length > 0 && paths.every(allowedPath),
    J(paths),
  );
  check(
    "the bridge loaded the shared reads (bridge/bridge-actions.js)",
    paths.includes("/bridge/bridge-actions.js"),
  );
  check(
    "this site never served its pages, site.js or app bundle to the caller",
    !paths.some((p) => p === "/" || p === "/index.html" || p === "/site.js" || p.startsWith("/assets/")),
  );
  check(
    "every network fetch got 200",
    allow.log
      .filter((l) => l.path === `/${NETWORK}.network.json` || l.path === "/agent-manifest.json")
      .every((l) => l.status === 200),
  );

  section("Credentials and router (spec §4 Router-only disclosure, §6)");
  const partnerChats = allow.records.filter((r) => r.kind === "chat" && r.role === "partner");
  check(
    "this network's model calls ran on the caller's router",
    partnerChats.length >= 1,
    `${partnerChats.length} partner model calls`,
  );
  check(
    `on the caller's model (${MODEL}), not this site's (alibaba/qwen3.8-flash)`,
    partnerChats.every((r) => r.model === MODEL),
    J(partnerChats.map((r) => r.model)),
  );
  check(
    "every model call carried the key, to the router only",
    allow.records.filter((r) => r.kind === "chat").every((r) => r.keyOk),
  );
  check(
    "no request to this site had an Authorization header",
    allow.log.every((l) => !l.authorization),
    J(allow.log.filter((l) => l.authorization).map((l) => l.path)),
  );
  check(
    "no request to this site carried the key cookie",
    allow.log.every((l) => !(l.cookies || []).some((c) => /nsweb/i.test(c))),
    J([...new Set(allow.log.flatMap((l) => l.cookies || []))]),
  );
  const routerHost = new URL(router.url).host;
  check(
    "the browser sent Authorization only to the router",
    sent.filter((r) => r.auth).every((r) => new URL(r.url).host === routerHost),
    J(sent.filter((r) => r.auth && new URL(r.url).host !== routerHost).map((r) => r.url)),
  );
  check("the key never appears in a URL", !sent.some((r) => r.keyInUrl));
  check(
    "this site's manifest router (api.otari.ai) was never contacted: it cannot replace the caller's router",
    !sent.some((r) => r.url.includes("otari.ai")),
  );

  section("Private context (spec §5, §6)");
  check(
    "the remote call carried no private context",
    remote?.sly === "{}" || remote?.sly === "null",
    remote?.sly,
  );
  check(
    "this network's first request had only a system and a user message",
    partnerChats[0] && J(partnerChats[0].roles) === J(["system", "user"]),
    J(partnerChats[0]?.roles),
  );

  // ---------------------------------------------------------------- decline
  section("Decline (spec §3.2 Consent)");
  const decline = await turn("http://localhost:8092/", "decline", peerLog);
  check("a card was shown and declined", !!decline.card);
  check("nothing at all reached this site", decline.log.length === 0, `${decline.log.length} requests`);
  check(
    "the caller was told the visitor declined; no partner model call",
    /declin/i.test(decline.final) && !decline.records.some((r) => r.role === "partner"),
    decline.final.slice(0, 140),
  );

  // ---------------------------------------------------------------- denied origin
  section("Denied origin (spec §6)");
  const deny = await turn("http://localhost:8093/", "allow", peerLog);
  // As the official L7 test notes, the runtime shows the card before it checks the policy;
  // what matters is that no one is contacted and the partner never runs.
  check("the partner never ran: no partner model call", !deny.records.some((r) => r.role === "partner"));
  check("nothing reached this site", deny.log.length === 0, `${deny.log.length} requests`);
  check(
    "a visible policy error names the origin",
    /allowed_peers|Policy/i.test(deny.final) && deny.final.includes("127.0.0.1:8090"),
    deny.final.slice(0, 160),
  );

  // ---------------------------------------------------------------- exact name
  section("Exact network name (spec §3.2 Published network resolution)");
  const wrongTurn = await turn("http://localhost:8094/", "allow", peerLog);
  const wrongPaths = wrongTurn.log.map((l) => l.path);
  check(
    "an unknown name fails; no other network is selected",
    !wrongPaths.includes(`/${NETWORK}.network.json`) && !wrongTurn.final.includes("PARTNER_ANSWER"),
    J(wrongPaths),
  );
  check(
    "the failure is reported to the caller",
    /Error|not|no network/i.test(wrongTurn.final),
    wrongTurn.final.slice(0, 160),
  );

  // ---------------------------------------------------------------- invalid network
  section("Invalid network (spec §3.1 Parse and validate, §6)");
  const bad = await turn("http://localhost:8096/", "allow", brokenLog);
  check(
    "the broken copy of this network is refused with an error",
    /Error from|missing|invalid/i.test(bad.final) && !bad.final.includes("PARTNER_ANSWER"),
    bad.final.slice(0, 160),
  );
  check("no model call ran for the invalid network", !bad.records.some((r) => r.role === "partner"));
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
