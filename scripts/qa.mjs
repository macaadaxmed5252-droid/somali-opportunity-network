#!/usr/bin/env node
// Runs every check of the project, one after the other, and reports one result (T14):
//
//   npm run qa                     # everything: needs Chrome and the internet
//   npm run qa -- --offline        # leaves out the suites that need the internet
//   npm run qa -- --only journeys  # the suites whose command has this word
//   CHROME_PATH=<msedge.exe> npm run qa -- --browser   # only the browser suites, in Edge
//
// It makes a fresh production build, serves it where a suite needs a server, and stops those
// servers. Each suite's full output goes to qa-output/<name>.log (ignored by git) and the
// summary to qa-output/summary.md. A suite left out is listed as "Not run", never as passed.
// Exit 1 if any suite fails. The suites are described in docs/TESTING.md.

import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "qa-output");
const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : "";
const offline = args.includes("--offline");
const browserOnly = args.includes("--browser");
const reference = path.resolve(root, "..", "agentic-web-reference");
const VITE = "http://localhost:4173";
const OFFICIAL = "http://127.0.0.1:8090";
const PAGES = [
  "/",
  "/opportunities",
  "/opportunities/harvard-cs50x",
  "/opportunities/chevening-scholarships",
  "/assistant",
  "/saved",
  "/how-it-works",
  "/about",
  "/no-such-page",
];

// [layer, npm script and arguments, {server, browser, internet}]. Order matters: the build
// comes first, and the suites that start their own vite preview come after ours has stopped
// (Vite runs one preview server per project).
const V = { server: "vite", browser: true };
const SUITES = [
  ["12 Production build", "build"],
  ["12 Production build", "check:build"],
  ["Static analysis", "lint"],
  ["Static analysis", "format:check"],
  ["Static analysis", "check:imports"],
  ["Static analysis", "check:tokens"],
  ["Static analysis", "check:i18n"],
  ["1 Unit", "test"],
  ["2 Component", "test:components"],
  ["5 Data validation", "validate:data"],
  ["5 Data validation", "validate:data -- --online", { internet: true }],
  ["6 Agent network", "check:network"],
  ["7 Browser runtime", "verify:runtime"],
  ["7 Browser runtime", "test:official", { browser: true }],
  ["3 Integration", `check:routes -- ${VITE}`, V],
  ["3 Integration", `check:state -- ${VITE}`, V],
  ["4 Website actions", `check:actions -- ${VITE}`, V],
  ["11 Responsive UI", `check:pages -- ${VITE}`, V],
  ["7 Browser runtime", `check:assistant -- ${VITE}`, V],
  ["10 Accessibility", "check:contrast"],
  ...PAGES.map((p) => ["10 Accessibility", `check:a11y -- ${VITE}${p}`, V]),
  ["10 Accessibility", `check:a11y -- ${VITE} --somali`, V],
  ["8 Peer interoperability", `check:public -- ${OFFICIAL}`, { server: "official" }],
  ["8 Peer interoperability", "check:peer", { browser: true }],
  ["8 Peer interoperability", "check:partner", { browser: true, internet: true }],
  ["9 Security regression", "check:security-static", { internet: true }],
  ["9 Security regression", "check:security", { browser: true }],
  ["User journeys (3, 4, 6, 7, 10, 11)", "check:journeys", { browser: true }],
];

const servers = {
  vite: {
    url: VITE,
    args: ["node_modules/vite/bin/vite.js", "preview", "--port", "4173", "--strictPort"],
  },
  official: {
    url: OFFICIAL,
    args: [path.join(reference, "skills/agentify-website/scripts/serve_site.mjs"), "dist", "--port", "8090"],
  },
};
let running = null; // { name, child }

async function stopServer() {
  if (!running) return;
  const { child } = running;
  running = null;
  const closed = new Promise((r) => child.once("exit", r));
  child.kill();
  await closed;
}
async function useServer(name) {
  if (running?.name === name) return;
  await stopServer();
  if (!name) return;
  const { url, args: serverArgs } = servers[name];
  const answers = () =>
    fetch(url).then(
      () => true,
      () => false,
    );
  if (await answers()) throw new Error(`Something else already answers at ${url}. Stop it first.`);
  const child = spawn(process.execPath, serverArgs, { cwd: root, stdio: "ignore" });
  running = { name, child };
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) break;
    if (await answers()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`The ${name} server did not start at ${url}.`);
}

function run(command) {
  return new Promise((resolve) => {
    // One fixed command line from the list above: npm is a script on Windows, so it needs a shell.
    const child = spawn(`npm run -s ${command}`, {
      cwd: root,
      shell: true,
      env: { ...process.env, NO_COLOR: "1" },
    });
    let text = "";
    child.stdout.on("data", (d) => (text += d));
    child.stderr.on("data", (d) => (text += d));
    child.on("close", (code) => resolve({ code, text }));
  });
}
/** The line of a suite's output that says how it ended. */
function lastWord(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const tests = lines.filter((l) => /^(ℹ|#) (tests|pass|fail) \d+/.test(l)).map((l) => l.slice(2));
  if (tests.length) return tests.join(", ");
  const said = lines.findLast((l) => /^(OK|FAILED|Tests? |✓ built|All matched)/.test(l));
  return (said ?? lines.at(-1) ?? "no output").slice(0, 140);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const started = new Date();
const rows = [];
try {
  for (const [layer, command, needs = {}] of SUITES) {
    if (only && command !== "build" && !command.includes(only)) continue;
    if (browserOnly && command !== "build" && !needs.browser) continue;
    if (offline && needs.internet) {
      rows.push({ layer, command, result: "Not run", detail: "needs the internet", seconds: 0 });
      continue;
    }
    const from = Date.now();
    let code;
    let text;
    try {
      await useServer(needs.server);
      ({ code, text } = await run(command));
    } catch (error) {
      code = 1;
      text = error.message;
    }
    const seconds = Math.round((Date.now() - from) / 1000);
    const name = command
      .replace(/https?:\/\/[^/ ]+/g, "")
      .replace(/[^a-z0-9]+/gi, "_")
      .replace(/_+$/, "");
    writeFileSync(path.join(out, `${name}.log`), `$ npm run ${command}\n${text}\nexit ${code}\n`);
    const row = { layer, command, result: code === 0 ? "Passed" : "Failed", detail: lastWord(text), seconds };
    rows.push(row);
    console.log(
      `${row.result.padEnd(7)} ${String(seconds).padStart(4)}s  npm run ${command}  (${row.detail})`,
    );
    if (command === "build" && code !== 0) break; // nothing after it would test this code
  }
} finally {
  await stopServer();
}
const failed = rows.filter((r) => r.result === "Failed").length;
const notRun = rows.filter((r) => r.result === "Not run").length;
const total = `${rows.length - failed - notRun} passed, ${failed} failed, ${notRun} not run`;
const cell = (s) => String(s).replaceAll("|", "\\|");
writeFileSync(
  path.join(out, "summary.md"),
  [
    `Run ${started.toISOString()}, Node ${process.version}, browser ${process.env.CHROME_PATH || "Chrome"}: ${total}.`,
    "",
    "| Layer | Command | Result | Output | Time |",
    "| --- | --- | --- | --- | --- |",
    ...rows.map(
      (r) =>
        `| ${r.layer} | \`npm run ${cell(r.command)}\` | ${r.result} | ${cell(r.detail)} | ${r.seconds} s |`,
    ),
    "",
  ].join("\n"),
);
console.log(`\n${failed ? "FAILED" : "OK"}: ${total} (qa-output/summary.md)`);
process.exit(failed ? 1 : 0);
