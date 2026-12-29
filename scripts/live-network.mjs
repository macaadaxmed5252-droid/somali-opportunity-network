// Runs the two-agent network against a real LLM, with the official runtime's own client
// (runtime/llm.js LlmClient) and runner (runtime/runner.js runAgent), the real website
// actions and the live verified dataset. It prints, for each request, which agents ran,
// every tool call with its arguments, each receipt's status, and the final answer.
//
// The key is read from the environment, or from .env.local (git-ignored) when the environment
// has none. It is never printed, logged or written.
//   LLM_API_KEY   required: a key for the router below (use one with a low spending limit)
//   LLM_BASE_URL  optional: an OpenAI-compatible router; default: the manifest's llm_router
//   LLM_MODEL     optional: default: the network's llm_config.model_name
//   LLM_MAX_TOKENS optional: the most tokens of one reply
//
// Usage: node scripts/live-network.mjs ["a request" ...]
//        node scripts/live-network.mjs --record=en "a request"
// With no requests it runs the four T8 validation requests. --record=<language> also writes the
// run, word for word, to src/config/recordedRuns/<language>.json when it passes: the example the
// assistant page shows to visitors without a key.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../public/", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const NAME = "somali_opportunity_network";
const CONFIG = read(`${NAME}.network.json`);
const MANIFEST = read("agent-manifest.json");
const DATA = readFileSync(new URL("data/opportunities.json", root), "utf8");
const BASE = "http://localhost:4173";
// Every link the dataset holds: official pages, evidence and sources.
const KNOWN_LINKS = new Set(
  JSON.parse(DATA)
    .records.flatMap((r) => [r.official_url, ...JSON.stringify(r).match(/https:\/\/[^"]+/g)])
    .map((link) => link.replace(/\/$/, "")),
);

const envFile = new URL("../.env.local", import.meta.url);
if (!process.env.LLM_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
const apiKey = process.env.LLM_API_KEY || "";
if (!apiKey) {
  console.error("Blocked: set LLM_API_KEY (and optionally LLM_BASE_URL, LLM_MODEL). Nothing was sent.");
  process.exit(2);
}
const baseUrl = process.env.LLM_BASE_URL || MANIFEST.llm_router.base_url;
const model = process.env.LLM_MODEL || CONFIG.llm_config.model_name;
const routerHost = new URL(baseUrl).host;

// The page's own data request is served from disk. Only the router may be reached.
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const u = new URL(String(url), BASE);
  // In Node the store asks for its own file (file:///.../public/data/opportunities.json).
  const dataFile = new URL("data/opportunities.json", root).href;
  if (u.href === dataFile || (u.origin === BASE && u.pathname === "/data/opportunities.json")) {
    return new Response(DATA, { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (u.host !== routerHost)
    throw new Error(`Refused a request to ${u.host}: only ${routerHost} is allowed.`);
  // LLM_MAX_TOKENS caps each reply: a router may refuse an uncapped one on a low balance.
  if (process.env.LLM_MAX_TOKENS && typeof init?.body === "string")
    init = {
      ...init,
      body: JSON.stringify({ ...JSON.parse(init.body), max_tokens: Number(process.env.LLM_MAX_TOKENS) }),
    };
  // A dropped connection is retried once: nothing reached the router, so nothing repeats.
  try {
    return await realFetch(url, init);
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return realFetch(url, init);
  }
};

const { ActionRegistry } = await import("../public/runtime/actions.js");
const { AgentNetwork } = await import("../public/runtime/kernel.js");
const { runAgent } = await import("../public/runtime/runner.js");
const { TraceBus } = await import("../public/runtime/trace.js");
const { LlmClient } = await import("../public/runtime/llm.js");
const { registerActions } = await import("../public/site-actions.js");
const { replyLanguage, withReplyLanguage } = await import("../public/core/reply-language.js");

const network = new AgentNetwork(CONFIG, NAME);
const registry = new ActionRegistry();
await registerActions({ register: registry.register.bind(registry, { base: BASE, network: NAME }) });

const record = /^--record=(en|so)$/.exec(process.argv.find((a) => a.startsWith("--record")) ?? "")?.[1];
const given = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const REQUESTS = given.length
  ? given
  : [
      "Free Python courses available in Somalia.",
      "Scholarships for Somali applicants.",
      "Compare three courses.",
      "Find beginner-friendly technology programs.",
    ];

// What each T8 request must show beyond delegation, checked against the calls and the answer.
const has = (calls, tool, test) => calls.some((c) => c.tool === tool && test(JSON.parse(c.args || "{}")));
const EXPECT = {
  "Free Python courses available in Somalia.": [
    "the researcher looked for python",
    (calls) =>
      ["website_search_opportunities", "website_filter_opportunities"].some((tool) =>
        has(calls, tool, (a) => /python/i.test(a.query || "")),
      ),
  ],
  "Scholarships for Somali applicants.": [
    "the answer names Chevening, the scholarship that names Somalia",
    (calls, answer) => /chevening/i.test(answer),
  ],
  "Compare three courses.": [
    "the researcher compared three records",
    (calls) => has(calls, "website_compare_opportunities", (a) => (a.ids || []).length === 3),
  ],
  "Find beginner-friendly technology programs.": [
    "the answer says what is not stated",
    (calls, answer) => /not stated/i.test(answer),
  ],
};

let failures = 0;
for (const text of REQUESTS) {
  const trace = new TraceBus();
  const llm = new LlmClient({ baseUrl, apiKey, trace, mock: false });
  // The runner asks the model in the network for each agent; the override picks LLM_MODEL.
  const ctx = {
    network,
    manifest: MANIFEST,
    actions: registry,
    baseOrigin: BASE,
    displayOrigin: new URL(BASE).host,
    trace,
    isTop: true,
    frontMan: network.findFrontMan(),
    history: [],
    llm,
    apiKey,
    routerBaseUrl: baseUrl,
    modelOverride: model,
  };
  const calls = [];
  const original = llm.chat.bind(llm);
  llm.chat = async (request) => {
    const agent = trace.spans.get(request.parentSpan)?.agent;
    // The same sentence the page adds for the front agent (site.js).
    const messages =
      agent === ctx.frontMan ? withReplyLanguage(request.messages, replyLanguage(text)) : request.messages;
    const reply = await original({ ...request, messages });
    for (const tc of reply.toolCalls || [])
      calls.push({ agent, tool: tc.function.name, args: tc.function.arguments });
    return reply;
  };
  console.log(`\n=== ${text}`);
  const started = Date.now();
  try {
    const result = await runAgent(ctx, ctx.frontMan, text, null, []);
    const agents = trace.events.filter((e) => e.kind === "agent" && e.phase === "start").map((e) => e.agent);
    const receipts = trace.events
      .filter((e) => e.kind === "tool_result")
      .map((e) => `${e.tool}: ${/"status":"(\w+)"/.exec(e.preview)?.[1] ?? "text"}`);
    console.log(`agents: ${agents.join(" -> ")}`);
    for (const c of calls) console.log(`  ${c.agent} called ${c.tool} ${c.args}`);
    console.log(`receipts: ${receipts.join(", ")}`);
    console.log(`time: ${((Date.now() - started) / 1000).toFixed(1)} s`);
    console.log(`answer:\n${result.text}`);
    const delegated = agents.includes("opportunity_researcher");
    const researched = calls.some(
      (c) => c.agent === "opportunity_researcher" && c.tool.startsWith("website_"),
    );
    const ok = receipts.some((r) => r.endsWith("succeeded"));
    // Grounding: every link in the answer must be a link in the verified dataset.
    const invented = (result.text.match(/https?:\/\/[^\s)\]>"'|]+/g) || []).filter(
      (link) => !KNOWN_LINKS.has(link.replace(/[.,;:]+$/, "").replace(/\/$/, "")),
    );
    if (!(delegated && researched && ok)) {
      failures += 1;
      console.log("FAILED: no delegation to the researcher with a succeeded website read.");
    } else if (invented.length) {
      failures += 1;
      console.log(`FAILED: links not in the verified data: ${invented.join(", ")}`);
    } else if (EXPECT[text] && !EXPECT[text][1](calls, result.text)) {
      failures += 1;
      console.log(`FAILED: expected ${EXPECT[text][0]}.`);
    } else {
      if (record) {
        const folder = new URL("../src/config/recordedRuns/", import.meta.url);
        mkdirSync(folder, { recursive: true });
        const run = {
          recordedOn: new Date().toISOString().slice(0, 10),
          model,
          seconds: Math.round((Date.now() - started) / 1000),
          question: text,
          steps: calls.map((c) => ({ agent: c.agent, tool: c.tool, args: JSON.parse(c.args || "{}") })),
          answer: result.text,
        };
        writeFileSync(new URL(`${record}.json`, folder), `${JSON.stringify(run, null, 2)}\n`);
      }
      console.log(
        `PASSED: the concierge delegated; the researcher read the verified records${EXPECT[text] ? `; ${EXPECT[text][0]}` : ""}.`,
      );
    }
  } catch (error) {
    failures += 1;
    console.log(`FAILED: ${error.message}`);
  }
}
process.exit(failures ? 1 : 0);
