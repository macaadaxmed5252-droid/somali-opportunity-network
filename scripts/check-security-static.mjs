#!/usr/bin/env node
// Static security checks (T13, docs/SECURITY_TEST_RESULTS.md):
//
//   node scripts/check-security-static.mjs
//
// 1. Dangerous sinks in this site's own code (src/, public/*.js, public/core/): HTML
//    injection, eval, string timers, open postMessage, console logging, network calls.
// 2. Secrets in every tracked file and in the whole git history, by provider key formats.
//    Known fake test keys are allowed by exact value. Set SON_PRIVATE_TERMS (comma-separated,
//    never committed) to also look for personal details; this file holds none.
// 3. Supply chain: every package from the npm registry over https with an integrity hash,
//    install scripts, licences of the packages the browser loads, and npm audit.
// The official runtime in public/runtime/ is not scanned for sinks: it is upstream code,
// checked byte for byte by npm run verify:runtime, and reviewed in docs/THREAT_MODEL.md.

import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { reporter } from "./lib/cdp.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { check, section, finish } = reporter();
const J = JSON.stringify;
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });

function files(dir, filter) {
  const out = [];
  for (const name of readdirSync(path.join(root, dir))) {
    const rel = path.posix.join(dir, name);
    if (statSync(path.join(root, rel)).isDirectory()) out.push(...files(rel, filter));
    else if (filter(rel)) out.push(rel);
  }
  return out;
}

// ---------------------------------------------------------------- 1. sinks
section("Dangerous sinks in this site's code");
const own = [
  ...files("src", (f) => /\.(jsx?|mjs)$/.test(f)),
  ...files("public", (f) => /^public\/[^/]+\.js$/.test(f) || /^public\/core\/.+\.js$/.test(f)),
  ...files("server", (f) => f.endsWith(".js")),
  ...files("functions", (f) => f.endsWith(".js")),
];
const SINKS = {
  "HTML injection (innerHTML, outerHTML, insertAdjacentHTML, document.write, dangerouslySetInnerHTML)":
    /\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write|dangerouslySetInnerHTML/,
  "code from strings (eval, new Function, string timers)":
    /\beval\s*\(|new Function\s*\(|set(Timeout|Interval)\s*\(\s*["'`]/,
  "javascript: URLs": /javascript:/i,
  "postMessage to any origin": /postMessage\([^)]*["']\*["']/,
  "console logging (could log private data)": /console\.(log|info|debug|warn|error)\s*\(/,
  "plain http:// URLs": /["'`]http:\/\/(?!localhost|127\.0\.0\.1)/,
  "window.open or location assignment (redirects)":
    /window\.open\s*\(|location\.(href|assign|replace)\s*[=(]/,
};
// Code only: block comments and whole-line comments are dropped first, so a comment that
// names a sink (such as "rejects javascript:") is not a hit.
const code = (f) =>
  readFileSync(path.join(root, f), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
// The one log line this site keeps, on purpose: the assistant failed to start. It logs the
// runtime's startup error (a manifest or network problem), which holds no key or chat text.
// The account server logs the kind of an unexpected error (such as "TypeError"), never its
// message, so no request data, token or database detail reaches the logs.
const ALLOWED = [
  'console.error("Assistant startup failed", error)',
  'console.error("api error", error?.name ?? "Error")',
];
for (const [label, pattern] of Object.entries(SINKS)) {
  const hits = own.filter((f) => {
    let text = code(f);
    for (const allowed of ALLOWED) text = text.replaceAll(allowed, "");
    return pattern.test(text);
  });
  check(`none: ${label}`, hits.length === 0, J(hits));
}
// Every network call in this site's code, by file. Each must be same-origin and fixed.
const fetches = own
  .map((f) => [f, code(f).match(/\bfetch\s*\([^)]*\)/g) || []])
  .filter(([, calls]) => calls.length);
check(
  "network calls: only the store's data file and the account client (no URL from input: no SSRF)",
  fetches.length === 2 &&
    fetches.some(([f, calls]) => f === "public/core/opportunity-store.js" && calls.length === 1) &&
    fetches.some(
      ([f, calls]) => f === "src/services/accountClient.js" && calls.join() === "fetch(path, init)",
    ),
  J(fetches),
);
// The account client's one fetch is reached only through call(method, "/api/..."): fixed
// same-origin paths written in the code, never a value from input.
const accountClient = code("src/services/accountClient.js");
const accountCalls = accountClient.match(/\bcall\(\s*"[A-Z]+",\s*[^,)]+/g) ?? [];
check(
  "the account client calls only fixed /api/ paths on this site",
  accountCalls.length >= 4 && accountCalls.every((c) => /,\s*"\/api\/[a-z/]+"$/.test(c)),
  J(accountCalls),
);
// The account server sends two kinds of request: to Google's fixed token address, and for the
// visitor's photo to Google's photo host only (https, lh<digit>.googleusercontent.com, no
// query, no redirects followed). Nothing else, and never an address from elsewhere.
const accountServer = code("server/accounts.js");
check(
  "the account server sends requests only to Google's token endpoint and photo host",
  (accountServer.match(/\bfetchImpl\s*\(/g) ?? []).length === 2 &&
    /fetchImpl\(GOOGLE_TOKEN,/.test(accountServer) &&
    /const GOOGLE_TOKEN = "https:\/\/oauth2\.googleapis\.com\/token";/.test(accountServer) &&
    /const address = pictureAddress\(picture\);\s*if \(!address\) return null;/.test(accountServer) &&
    /fetchImpl\(address, \{ method: "GET", redirect: "error" \}\)/.test(accountServer) &&
    accountServer.includes("const PICTURE_HOST = /^lh[0-9]\\.googleusercontent\\.com$/;") &&
    /url\.protocol !== "https:" \|\| !PICTURE_HOST\.test\(url\.hostname\)/.test(accountServer),
);
const store = readFileSync(path.join(root, "public/core/opportunity-store.js"), "utf8");
check(
  "the store fetches a fixed same-origin path",
  /DATA_URL|data\/opportunities\.json/.test(store) && !/fetch\s*\(\s*(url|input|args|request)\b/.test(store),
);
// Closed action schemas are checked per action in tests/siteActions.test.mjs.

// ---------------------------------------------------------------- 2. secrets
section("Secrets: tracked files and the whole git history");
const KEY_FORMATS = {
  "OpenRouter key": /sk-or-v1-[0-9a-f]{32,}/,
  "OpenAI key": /sk-(proj-)?[A-Za-z0-9_-]{32,}/,
  "Anthropic key": /sk-ant-[A-Za-z0-9_-]{20,}/,
  "Otari key": /otk_[A-Za-z0-9]{16,}/,
  "GitHub token": /gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/,
  "Google API key": /AIza[0-9A-Za-z_-]{35}/,
  "AWS access key": /AKIA[0-9A-Z]{16}/,
  "Slack token": /xox[baprs]-[A-Za-z0-9-]{10,}/,
  "private key": /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  "JSON Web Token": /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
};
// The fake keys the tests use on purpose, by exact value.
const FAKES = ["sk-test-not-a-real-key", "test-key-not-a-secret"];
const tracked = git("ls-files").split("\n").filter(Boolean);
const history = git("log", "-p", "--all", "--no-color", "--format=commit %H");
for (const [label, pattern] of Object.entries(KEY_FORMATS)) {
  const global = new RegExp(pattern.source, "g");
  const inHistory = (history.match(global) || []).filter((m) => !FAKES.includes(m));
  check(`no ${label} in any commit`, inHistory.length === 0, `${inHistory.length} found`);
}
// Files not committed yet, tracked or new (ignored files such as .env.local are skipped).
const working = [
  ...new Set([...tracked, ...git("ls-files", "--others", "--exclude-standard").split("\n").filter(Boolean)]),
]
  .filter((f) => !/\.(png|jpg|jpeg|gif|ico|woff2?)$/.test(f))
  .map((f) => {
    try {
      return readFileSync(path.join(root, f), "utf8");
    } catch {
      return "";
    }
  })
  .join("\n");
for (const [label, pattern] of Object.entries(KEY_FORMATS)) {
  const found = (working.match(new RegExp(pattern.source, "g")) || []).filter((m) => !FAKES.includes(m));
  check(`no ${label} in the working files`, found.length === 0, `${found.length} found`);
}
check(
  "no .env file is tracked (only .env.example)",
  tracked.filter((f) => /(^|\/)\.env/.test(f)).every((f) => f.endsWith(".env.example")),
  J(tracked.filter((f) => /(^|\/)\.env/.test(f))),
);
const gitignore = readFileSync(path.join(root, ".gitignore"), "utf8");
check(".gitignore ignores .env files", /^\.env/m.test(gitignore) || /^\*\.local/m.test(gitignore));
check("CLAUDE.md is not tracked", !tracked.some((f) => /(^|\/)CLAUDE\.md$/i.test(f)));
const privateTerms = (process.env.SON_PRIVATE_TERMS || "")
  .split(",")
  .map((t) => t.trim().toLowerCase())
  .filter(Boolean);
if (privateTerms.length) {
  const head = tracked
    .filter((f) => !/\.(png|jpg|woff2?|ico)$/.test(f))
    .map((f) => readFileSync(path.join(root, f), "utf8").toLowerCase());
  check(
    `no personal detail (SON_PRIVATE_TERMS, ${privateTerms.length} terms) in the current files`,
    !privateTerms.some((t) => head.some((text) => text.includes(t))),
  );
  const inHistory = privateTerms.filter((t) => history.toLowerCase().includes(t)).length;
  console.log(`  note: personal terms found in older commits: ${inHistory} of ${privateTerms.length}`);
} else {
  console.log("  note: SON_PRIVATE_TERMS not set; the personal-detail scan was skipped");
}

// ---------------------------------------------------------------- 3. supply chain
section("Supply chain");
const lock = JSON.parse(readFileSync(path.join(root, "package-lock.json"), "utf8"));
const packages = Object.entries(lock.packages).filter(([k]) => k);
check("lockfile v3 is committed", lock.lockfileVersion === 3 && tracked.includes("package-lock.json"));
const offRegistry = packages.filter(
  ([, p]) => p.resolved && !p.resolved.startsWith("https://registry.npmjs.org/"),
);
check(
  "every package comes from the npm registry over https",
  offRegistry.length === 0,
  J(offRegistry.map(([k]) => k)),
);
const noIntegrity = packages.filter(([, p]) => !p.link && !p.inBundle && !p.integrity);
check(
  "every package has an integrity hash (bundled ones are covered by their parent's)",
  noIntegrity.length === 0,
  J(noIntegrity.map(([k]) => k)),
);
check(
  "every integrity hash is sha512",
  packages.filter(([, p]) => p.integrity).every(([, p]) => p.integrity.startsWith("sha512-")),
);
const installScripts = packages.filter(([, p]) => p.hasInstallScript).map(([k]) => k);
check(
  "install scripts: only fsevents (optional, macOS only, not installed on Windows or Vercel's Linux)",
  J(installScripts) === J(["node_modules/fsevents"]) &&
    lock.packages["node_modules/fsevents"].optional === true,
  J(installScripts),
);
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const licences = Object.keys(pkg.dependencies).map((name) => {
  const meta = JSON.parse(readFileSync(path.join(root, "node_modules", name, "package.json"), "utf8"));
  return [name, meta.license];
});
check(
  "the packages the browser loads have permissive licences (MIT, ISC, OFL-1.1)",
  licences.every(([, l]) => /^(MIT|ISC|OFL-1\.1)$/.test(l)),
  J(licences),
);
check(
  "no third-party script or CDN in the page source",
  !/<script[^>]+src=["']https?:/i.test(readFileSync(path.join(root, "index.html"), "utf8")),
);
let audit;
try {
  audit = JSON.parse(execFileSync("npm", ["audit", "--json"], { cwd: root, encoding: "utf8", shell: true }));
} catch (error) {
  audit = JSON.parse(error.stdout || "{}");
}
const v = audit.metadata?.vulnerabilities || {};
check("npm audit: no known vulnerability", (v.total ?? -1) === 0, J(v));

process.exit(finish());
