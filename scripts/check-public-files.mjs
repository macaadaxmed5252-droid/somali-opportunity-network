#!/usr/bin/env node
// Checks the site's public Open Agentic Web files (T10) over HTTP, as another site's browser
// reads them, against the MVP Profile 0.2 spec (§2, §3.3, §3.4, §5) and the agentify-website
// skill. Pass the base URL of a server that serves the build with the hosting headers, such as
// the skill's own serve_site.mjs:
//
//   npm run build
//   node ../agentic-web-reference/skills/agentify-website/scripts/serve_site.mjs dist --port 8090
//   node scripts/check-public-files.mjs http://127.0.0.1:8090
//
// It also checks that vercel.json gives the production host the same headers, and scans
// every published file for secrets, local paths and loopback URLs.

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHocon } from "../public/runtime/hocon.js";
import { AgentNetwork, validateNetwork } from "../public/runtime/kernel.js";
import { reporter } from "./lib/cdp.mjs";
import { PARTNER_SITES } from "../public/core/partner-sites.js";

const base = (process.argv[2] || "").replace(/\/$/, "");
if (!base) {
  console.error("Usage: node scripts/check-public-files.mjs <base-url>");
  process.exit(2);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CALLER = "https://caller.example"; // stands for any other site, as check_partner.mjs does
const { check, section, finish } = reporter();
const J = JSON.stringify;
const same = (a, b) => J(a) === J(b);

/** GETs one path with another site's Origin and no credentials, as a calling browser does. */
async function get(urlPath) {
  let response = await fetch(base + urlPath, { headers: { Origin: CALLER }, redirect: "manual" });
  // Cloudflare Pages (T15) answers /x.html with a permanent redirect to /x on the same site, and
  // the runtime follows it (official check_partner.mjs says so). Only that redirect is followed:
  // any other one fails the status checks below.
  let redirected = null;
  const location = response.headers.get("location");
  if ([301, 308].includes(response.status) && location && urlPath.endsWith(".html")) {
    const target = new URL(location, base + urlPath);
    if (target.origin === new URL(base).origin && target.pathname === urlPath.slice(0, -5)) {
      redirected = target.pathname;
      response = await fetch(target, { headers: { Origin: CALLER }, redirect: "manual" });
    }
  }
  const text = await response.text();
  return {
    path: urlPath,
    redirected,
    status: response.status,
    type: response.headers.get("content-type") || "",
    cors: response.headers.get("access-control-allow-origin"),
    csp: response.headers.get("content-security-policy"),
    text,
  };
}
const json = (file) => {
  try {
    return JSON.parse(file.text);
  } catch {
    return undefined;
  }
};

// ---------------------------------------------------------------- the files
section("Public files: status, content type, CORS (spec §3.3, §3.4)");
const manifestFile = await get("/agent-manifest.json");
const manifest = json(manifestFile) || {};
const entry = manifest.networks?.[0] || {};
const networkPath = "/" + String(entry.hocon || "").replace(/^(\.\/|\/)+/, "");
const protocolName = String(manifest.linking?.protocol || "").match(/^([a-z][a-z0-9-]*)-link\/v1$/)?.[1];

// Public agent artifacts: readable by any site. The others stay on this origin (no CORS).
const PUBLIC = [
  ["/agent-manifest.json", "application/json"],
  [networkPath, "application/json"],
  ["/links.json", "application/json"],
  ["/agent-mcp.json", "application/json"],
  [`/.well-known/${protocolName}.json`, "application/json"],
  [`/.well-known/${protocolName}-agent.json`, "application/json"],
];
const SAME_ORIGIN = [
  ["/" + String(manifest.actions?.module || "").replace(/^\.\//, ""), "javascript"],
  ["/" + String(manifest.actions?.bridge || "").replace(/^\.\//, ""), "text/html"],
  ["/bridge/agent-manifest.json", "application/json"],
  ["/bridge/bridge-actions.js", "javascript"],
  ["/runtime/index.js", "javascript"],
  ["/runtime/action-bridge.js", "javascript"],
  ["/runtime/sandbox-worker.js", "javascript"],
  ["/data/opportunities.json", "application/json"],
];
const files = {};
for (const [p, type] of PUBLIC) {
  const f = p === "/agent-manifest.json" ? manifestFile : await get(p);
  files[p] = f;
  check(
    `${p}: 200, ${type}, Access-Control-Allow-Origin: *`,
    f.status === 200 && f.type.startsWith(type) && f.cors === "*",
    `${f.status} ${f.type} cors=${f.cors}`,
  );
  check(`${p}: valid JSON`, json(f) !== undefined);
}
for (const [p, type] of SAME_ORIGIN) {
  const f = await get(p);
  files[p] = f;
  check(
    `${p}: 200, ${type}, no CORS header (stays on this origin)`,
    f.status === 200 && f.type.includes(type) && f.cors === null,
    `${f.status} ${f.type} cors=${f.cors}${f.redirected ? ` (after the host's redirect to ${f.redirected})` : ""}`,
  );
}
const worker = files["/runtime/sandbox-worker.js"];
check(
  "runtime/sandbox-worker.js has the skill's locked-down CSP",
  worker.csp === "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
  worker.csp,
);

// ---------------------------------------------------------------- the manifest
section("agent-manifest.json (spec §3.3; skill bundle_and_hosting.md)");
const network = json(files[networkPath]) || {};
const agents = new Map((network.tools || []).map((a) => [a.name, a]));
check(
  "exactly one network, with name, front_man and hocon",
  (manifest.networks || []).length === 1 && !!entry.name && !!entry.front_man && !!entry.hocon,
  J(Object.keys(entry)),
);
check(
  "hocon is the resolved JSON, named <network>.network.json, relative to the site base",
  entry.hocon === `./${entry.name}.network.json`,
  entry.hocon,
);
check(
  "front agent identity: front_man is an agent of the network",
  agents.has(entry.front_man),
  entry.front_man,
);
check(
  "front agent has instructions and a function description",
  !!agents.get(entry.front_man)?.instructions && !!agents.get(entry.front_man)?.function?.description,
);
check(
  "network metadata: description and sample_queries match the network's",
  entry.description === network.metadata?.description &&
    same(entry.sample_queries, network.metadata?.sample_queries),
);
check(
  "brand and theme.primary (hex) set",
  !!manifest.brand && /^#[0-9a-f]{6}$/i.test(manifest.theme?.primary || ""),
  `${manifest.brand} ${manifest.theme?.primary}`,
);
const router = manifest.llm_router || {};
check(
  "inference: llm_router base_url and byok_router are https, mock false",
  /^https:\/\//.test(router.base_url) && /^https:\/\//.test(router.byok_router) && router.mock === false,
  J(router),
);
check(
  "inference: the default router is this site's own no-key demo; a visitor's key goes to another host",
  router.publisher_funded === true &&
    router.base_url.endsWith("/api/demo/v1") &&
    new URL(router.base_url).host !== new URL(router.byok_router).host,
  J(router),
);
check(
  "inference: the network names a model as a hint",
  !!network.llm_config?.model_name,
  network.llm_config?.model_name,
);
// Since T12 the concierge calls one partner site (docs/PEER_INTEROPERABILITY.md).
const partnerOrigins = PARTNER_SITES.map((p) => p.origin);
check(
  "peer policy: closed; allowed_peers is exactly the partner sites' https origins; no denied origins listed",
  manifest.peer_policy?.mode === "closed" &&
    same(manifest.allowed_peers, partnerOrigins) &&
    partnerOrigins.every((o) => o.startsWith("https://")) &&
    same(manifest.peer_policy?.deny_origins, []),
  J(manifest.allowed_peers),
);
const urlRefs = [...agents.values()].flatMap((a) =>
  (a.tools || []).filter((t) => typeof t !== "string" || /^https?:/.test(t)),
);
check(
  "peer policy is consistent: the network calls only the partner networks, labelled, and no MCP server",
  same(
    urlRefs,
    PARTNER_SITES.map((p) => p.network_url),
  ) && PARTNER_SITES.every((p) => network.link_labels?.[p.network_url] === p.name),
  J(urlRefs),
);
check(
  "compatibility: static deployment, self-contained runtime, direct BYOK, no MCP facade",
  manifest.deployment?.mode === "static" &&
    manifest.deployment?.self_contained_runtime === true &&
    manifest.deployment?.browser_mock === false &&
    manifest.deployment?.direct_byok === true &&
    manifest.deployment?.public_mcp_facade === false,
  J(manifest.deployment),
);
const runtimeReadme = await readFile(path.join(root, "public/runtime/README.md"), "utf8");
check(
  `compatibility: protocol names use the runtime's protocol (${protocolName})`,
  !!protocolName &&
    runtimeReadme.includes(protocolName) &&
    manifest.agent_mcp?.protocol === `${protocolName}-agent-mcp/v1`,
);

// ---------------------------------------------------------------- the network
section("Resolved network (spec §2, §2.1, §2.2)");
let validation;
try {
  validation = validateNetwork(new AgentNetwork(parseHocon(files[networkPath].text), entry.name));
} catch (error) {
  validation = { errors: [error.message] };
}
check(
  "the runtime's Neuro SAN validator accepts it (0 errors)",
  validation.errors.length === 0,
  J(validation.errors),
);
check(
  "data only: no include, no ${…} substitution, no file paths",
  !/include\s*["(]|\$\{|file:\/\//.test(files[networkPath].text),
);
const hoconSource = await readFile(path.join(root, `public/${entry.name}.hocon`), "utf8");
check(
  "it is not the authoring HOCON: it is generated JSON, the HOCON source is separate",
  files[networkPath].text.trimStart().startsWith("{") &&
    !files[networkPath].text.includes("#") &&
    hoconSource !== files[networkPath].text,
);
const missing = [];
for (const agent of agents.values()) {
  for (const ref of agent.tools || [])
    // A partner network URL is not an agent here; the peer policy checks cover it.
    if (typeof ref === "string" && !agents.has(ref) && !/^https:\/\//.test(ref))
      missing.push(`${agent.name} → ${ref}`);
}
check(
  "every agent and tool an agent references exists (partner URLs aside)",
  missing.length === 0,
  J(missing),
);
const reachable = new Set([entry.front_man]);
for (let grew = true; grew;) {
  grew = false;
  for (const name of [...reachable])
    for (const ref of agents.get(name)?.tools || [])
      if (!reachable.has(ref)) (reachable.add(ref), (grew = true));
}
check(
  "every agent is reachable from the front agent",
  [...agents.keys()].every((n) => reachable.has(n)),
  [...agents.keys()].filter((n) => !reachable.has(n)).join(", "),
);
const llmAgents = [...agents.values()].filter((a) => !a.class && !a.toolbox);
check(
  "each LLM agent has a description, instructions and a step limit",
  llmAgents.length === 2 &&
    llmAgents.every((a) => a.function?.description && a.instructions) &&
    network.max_steps > 0,
  llmAgents.map((a) => a.name).join(", "),
);
const websiteTools = [...agents.keys()]
  .filter((n) => n.startsWith("website_"))
  .map((n) => n.slice(8))
  .sort();
check(
  "capability declarations: website_* tools = manifest actions.agentTools",
  same(websiteTools, [...(manifest.actions?.agentTools || [])].sort()),
  J(websiteTools),
);
const researcher = agents.get("opportunity_researcher");
check(
  "the delegated agent exposes a JSON Schema input",
  researcher?.function?.parameters?.type === "object" && !!researcher.function.parameters.properties,
);
const toolboxes = [...agents.values()].filter((a) => a.name.startsWith("website_"));
check(
  "each website_* tool is a toolbox reference the runtime fills from the registered action",
  toolboxes.length > 0 && toolboxes.every((a) => a.toolbox === a.name && !a.instructions),
);
// The actions module declares each action's input and output schema; the runtime validates
// every call's arguments and result against them (spec §2.1 "Invocation schemas").
const actionsSource = files["/site-actions.js"]?.text || "";
const declared = (manifest.actions?.agentTools || []).map((name) => {
  const start = actionsSource.indexOf(`name: "${name}"`);
  const next = actionsSource.indexOf('name: "', start + 1);
  const body = start < 0 ? "" : actionsSource.slice(start, next < 0 ? undefined : next);
  return {
    name,
    input: /inputSchema:\s*\{\s*type: "object"/.test(body),
    output: body.includes("outputSchema:"),
  };
});
check(
  "each declared action is registered with an object inputSchema and an outputSchema",
  declared.every((d) => d.input && d.output),
  J(declared.filter((d) => !d.input || !d.output)),
);

// ---------------------------------------------------------------- cross-references
section("Cross-references between the files");
const links = json(files["/links.json"]) || {};
check(
  "links.json: version 1, keyed by this network, no peer bindings",
  links.version === 1 &&
    same(Object.keys(links.networks || {}), [entry.name]) &&
    same(links.networks[entry.name], {}),
);
check("agent-mcp.json is the manifest's agent_mcp", same(json(files["/agent-mcp.json"]), manifest.agent_mcp));
check(
  `.well-known/${protocolName}-agent.json is the manifest's agent_mcp`,
  same(json(files[`/.well-known/${protocolName}-agent.json`]), manifest.agent_mcp),
);
check(
  `.well-known/${protocolName}.json is the manifest's linking`,
  same(json(files[`/.well-known/${protocolName}.json`]), manifest.linking),
);
check(
  "agent_mcp and linking name the same network and front agent; available: false",
  manifest.agent_mcp?.network === entry.name &&
    manifest.agent_mcp?.front_man === entry.front_man &&
    manifest.agent_mcp?.available === false &&
    manifest.linking?.exports?.length === 1 &&
    manifest.linking.exports[0].network === entry.name &&
    manifest.linking.exports[0].front_man === entry.front_man &&
    manifest.linking.exports[0].url === entry.name &&
    same(manifest.linking.exports[0].aliases, [entry.name, entry.front_man]) &&
    same(manifest.linking.imports, []),
);
const bridgeManifest = json(files["/bridge/agent-manifest.json"]) || {};
check(
  "bridge/agent-manifest.json names the same network and shares only bridge/bridge-actions.js",
  bridgeManifest.networks?.[0]?.name === entry.name &&
    bridgeManifest.actions?.module === "./bridge-actions.js",
);
check(
  "peer-network URL resolves: <base>/<network> → this manifest's exact entry",
  new URL(entry.name, base + "/").href === `${base}/${entry.name}`,
);

// ---------------------------------------------------------------- production hosting
section("vercel.json gives production the same headers (spec §3.4)");
const vercel = JSON.parse(await readFile(path.join(root, "vercel.json"), "utf8"));
const toRegex = (source) => new RegExp(`^${source.replace(/\\\./g, "\\.")}$`);
const corsSources = vercel.headers
  .filter((h) => h.headers.some((x) => x.key === "Access-Control-Allow-Origin"))
  .map((h) => h.source);
const corsFor = (p) => corsSources.some((s) => toRegex(s).test(p));
check(
  "every public artifact gets Access-Control-Allow-Origin: *",
  PUBLIC.every(([p]) => corsFor(p)),
  PUBLIC.filter(([p]) => !corsFor(p))
    .map(([p]) => p)
    .join(", "),
);
check(
  "nothing else gets CORS (actions, bridge, runtime, data, pages)",
  SAME_ORIGIN.every(([p]) => !corsFor(p)) && !corsFor("/") && !corsFor("/assistant"),
  J(corsSources),
);
check(
  "every CORS value is *, with no credentials allowed",
  vercel.headers.every((h) =>
    h.headers.every(
      (x) =>
        x.key !== "Access-Control-Allow-Credentials" &&
        (x.key !== "Access-Control-Allow-Origin" || x.value === "*"),
    ),
  ),
);
check(
  "sandbox-worker.js CSP is in vercel.json",
  vercel.headers.some(
    (h) => h.source === "/runtime/sandbox-worker.js" && h.headers.some((x) => x.value === worker.csp),
  ),
);
// Since T13 pages refuse to be framed (clickjacking), except the bridge, which other sites
// load in a frame. scripts/check-security.mjs tests this in a browser.
const rulesFor = (p) =>
  vercel.headers.filter((h) => new RegExp("^" + h.source + "$").test(p)).flatMap((h) => h.headers);
check(
  "pages refuse framing (frame-ancestors 'none', X-Frame-Options DENY); the bridge does not",
  ["/", "/assistant", "/saved"].every(
    (p) =>
      rulesFor(p).some((x) => x.key === "Content-Security-Policy" && x.value === "frame-ancestors 'none'") &&
      rulesFor(p).some((x) => x.key === "X-Frame-Options" && x.value === "DENY"),
  ) &&
    !rulesFor("/bridge/action-bridge.html").some((x) =>
      /X-Frame-Options|frame-ancestors/i.test(x.key + x.value),
    ),
);
// The bridge may be framed, but it still runs only this site's own scripts (V-1).
check(
  "the action bridge has its own CSP: own scripts and requests only, no object or base hijack",
  rulesFor("/bridge/action-bridge.html").some(
    (x) =>
      x.key === "Content-Security-Policy" &&
      ["default-src 'self'", "script-src 'self'", "object-src 'none'", "base-uri 'none'"].every((d) =>
        x.value.includes(d),
      ),
  ),
);

// The production host is Cloudflare Pages (T15), which reads public/_headers. Its rules must
// give every path the same headers as vercel.json, which the local test servers apply.
section("public/_headers (Cloudflare Pages) gives the same headers as vercel.json");
const cfRules = [];
for (const line of (await readFile(path.join(root, "public/_headers"), "utf8")).split(/\r?\n/)) {
  if (!line.trim() || line.trim().startsWith("#")) continue;
  if (!/^\s/.test(line)) cfRules.push({ path: line.trim(), ops: [] });
  else {
    const t = line.trim();
    cfRules
      .at(-1)
      .ops.push(
        t.startsWith("! ")
          ? { drop: t.slice(2).toLowerCase() }
          : { set: t.slice(0, t.indexOf(":")).toLowerCase(), value: t.slice(t.indexOf(":") + 1).trim() },
      );
  }
}
// Cloudflare: its default headers first, then the rules in file order, "*" matches anything, a header set twice is joined
// with a comma, and "! Name" removes what earlier rules added.
const cfHeaders = (p) => {
  const out = { "access-control-allow-origin": "*" }; // Cloudflare Pages' own default (T15)
  for (const rule of cfRules) {
    const pattern = new RegExp(
      "^" + rule.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*") + "$",
    );
    if (!pattern.test(p)) continue;
    for (const op of rule.ops)
      if (op.drop) delete out[op.drop];
      else out[op.set] = op.set in out ? `${out[op.set]}, ${op.value}` : op.value;
  }
  return out;
};
const vercelHeaders = (p) => {
  const out = {};
  for (const rule of vercel.headers)
    if (new RegExp(`^${rule.source}$`).test(p))
      for (const { key, value } of rule.headers) out[key.toLowerCase()] = value;
  return out;
};
const sorted = (o) => J(Object.fromEntries(Object.entries(o).sort()));
const comparePaths = [
  "/",
  "/assistant",
  "/opportunities/harvard-cs50x",
  ...PUBLIC.map(([p]) => p),
  ...SAME_ORIGIN.map(([p]) => p),
];
const differs = comparePaths.filter((p) => sorted(cfHeaders(p)) !== sorted(vercelHeaders(p)));
check(
  `${comparePaths.length} paths: the same headers on Cloudflare as in vercel.json`,
  differs.length === 0,
  differs.map((p) => `${p}: ${sorted(cfHeaders(p))} vs ${sorted(vercelHeaders(p))}`).join(" | "),
);

// ---------------------------------------------------------------- what is published
section("Published content: no secrets, private context, local paths or loopback URLs (spec §5)");
const dist = path.join(root, "dist");
const published = [];
async function walk(dir) {
  for (const d of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) await walk(p);
    else if (/\.(json|js|html|hocon|css|txt|svg|md)$/.test(d.name)) published.push(p);
  }
}
await walk(dist);
const rel = (p) => path.relative(dist, p).replaceAll("\\", "/");
const SECRET =
  /\b(sk-[A-Za-z0-9_-]{20,}|sk-or-v1-[0-9a-f]{20,}|otk_[A-Za-z0-9]{12,}|AIza[0-9A-Za-z_-]{30,}|gsk_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})|BEGIN [A-Z ]*PRIVATE KEY|Bearer [A-Za-z0-9._-]{20,}/;
const LOCAL_PATH =
  /[A-Za-z]:\\\\?(Users|Windows)|\/Users\/[a-z]|\/home\/[a-z]|Documents[\\/]Cv projects|agentic-web-reference/i;
const hits = { secret: [], path: [], loopback: [], email: [] };
for (const file of published) {
  const text = await readFile(file, "utf8");
  const name = rel(file);
  if (SECRET.test(text)) hits.secret.push(name);
  if (LOCAL_PATH.test(text)) hits.path.push(name);
  // The official runtime's code mentions loopback hosts to decide its own behaviour; artifacts must not.
  // One exception, checked exactly: the page CSP's connect-src lets a visitor use an AI router on
  // their own computer (spec §1.2 "local model servers"). It names no URL the site uses.
  const scanned = text
    .replaceAll("&#39;", "'")
    .replace(/(connect-src 'self' https: )http:\/\/localhost:\* http:\/\/127\.0\.0\.1:\*/g, "$1");
  if (
    !name.startsWith("runtime/") &&
    !name.startsWith("assets/") &&
    /\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(scanned)
  )
    hits.loopback.push(name);
  // No e-mail address outside the official runtime, whose license credits name third parties
  // (it is verified byte-identical to upstream by npm run verify:runtime). No personal detail is
  // written in this check itself (T13).
  if (
    !name.startsWith("runtime/") &&
    /[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(
      text.replace(
        /@(media|import|layer|theme|font-face|keyframes|supports|property|container|apply|tailwind|utility|custom-variant|source|reference|charset|param|returns?|type|typedef|example|see|link|throws|deprecated|internal|private|module)\b/g,
        "",
      ),
    )
  )
    hits.email.push(name);
}
check(
  `${published.length} published text files scanned: no API keys, tokens or private keys`,
  hits.secret.length === 0,
  J(hits.secret),
);
check("no internal filesystem paths", hits.path.length === 0, J(hits.path));
check(
  "no localhost or loopback URLs outside the runtime's own code",
  hits.loopback.length === 0,
  J(hits.loopback),
);
check(
  "no personal email address (license credits inside the official runtime aside)",
  hits.email.length === 0,
  J(hits.email),
);
const distNames = published.map(rel);
check(
  "no .env, test, script or source-map files published",
  !distNames.some((n) => /(^|\/)\.env|^tests\/|^scripts\/|\.map$/.test(n)),
  J(distNames.filter((n) => /\.env|tests\/|scripts\/|\.map$/.test(n))),
);
check(
  "the network carries no private context (no sly_data allowances or link bindings)",
  !/"(allow|sly_data|links|link_slots)"\s*:/.test(files[networkPath].text),
);

const home = await get("/");
const pageCsp =
  home.text
    .match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/)?.[1]
    ?.replaceAll("&#39;", "'") || "";
check(
  "the published page has a restrictive CSP: own scripts only, Trusted Types, no object or base hijack",
  /script-src 'self'(;|$)/.test(pageCsp) &&
    pageCsp.includes("require-trusted-types-for 'script'") &&
    pageCsp.includes("trusted-types agentify-website") &&
    pageCsp.includes("object-src 'none'") &&
    pageCsp.includes("base-uri 'self'") &&
    !/unsafe-eval|script-src[^;]*https:/.test(pageCsp),
  pageCsp.slice(0, 80),
);
check("the published page loads no third-party script", !/<script[^>]+src="https?:/i.test(home.text));
const frameSrc =
  pageCsp
    .match(/frame-src ([^;]*)/)?.[1]
    .trim()
    .split(/\s+/) || [];
check(
  "the page CSP allows frames only from itself and the partner origins (their action bridges)",
  same(frameSrc, ["'self'", ...partnerOrigins]),
  J(frameSrc),
);

process.exit(finish());
