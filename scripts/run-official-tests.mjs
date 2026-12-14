#!/usr/bin/env node
// Runs the reference repository's own tests (T11) against the runtime this site publishes.
//
//   node scripts/run-official-tests.mjs [--chrome-linking] [--keep]
//
// The official tests import the runtime from skills/agentify-website/runtime by relative
// path. This script builds a mirror of the reference repository in a temp folder, outside
// both repositories, and puts this site's public/runtime there instead, so the tests run on
// the exact bytes the site serves. Every example site in the mirror also gets this site's
// runtime, and this site's public/ folder is added as one more example, so the official
// Trusted Types sink scan reads this site's own code too. The reference repository is only
// read.
//
// Suites: the runtime unit tests (tests/skills/agentify-website/runtime) and the linking
// Node tests (tests/linking/linking.test.mjs). --chrome-linking also runs the linking Chrome
// check (tests/linking/chrome/run_linking_check.mjs), which needs ports 8080-8083, 8791 and
// 9782.

import { spawnSync } from "node:child_process";
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reference = path.resolve(site, "..", "agentic-web-reference");
const chrome = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const keep = process.argv.includes("--keep");
const chromeLinking = process.argv.includes("--chrome-linking");

if (!existsSync(path.join(reference, "skills", "agentify-website"))) {
  console.error(`The reference repository is not at ${reference}.`);
  process.exit(2);
}
const mirror = await mkdtemp(path.join(os.tmpdir(), "son-official-"));
const ours = path.join(site, "public", "runtime");
const copy = (from, to) => cp(path.join(reference, from), path.join(mirror, to ?? from), { recursive: true });

await copy("tests/skills");
await copy("tests/linking");
await copy("skills/agentify-website/scripts");
await copy("skills/agentify-website/templates");
await cp(ours, path.join(mirror, "skills/agentify-website/runtime"), { recursive: true });
for (const name of await readdir(path.join(reference, "examples"))) {
  await copy(`examples/${name}`);
  if (existsSync(path.join(mirror, "examples", name, "runtime"))) {
    await rm(path.join(mirror, "examples", name, "runtime"), { recursive: true });
    await cp(ours, path.join(mirror, "examples", name, "runtime"), { recursive: true });
  }
}
await cp(path.join(site, "public"), path.join(mirror, "examples", "somali_opportunity_network"), {
  recursive: true,
});

const env = { ...process.env, CHROME: chrome };
const results = [];
function run(label, args) {
  console.log(`\n=== ${label}`);
  const r = spawnSync(process.execPath, args, { cwd: mirror, env, encoding: "utf8", timeout: 900_000 });
  const out = `${r.stdout}${r.stderr}`;
  const summary = out
    .split("\n")
    .filter((l) => /^ℹ (tests|pass|fail|skipped|cancelled)|^✖|^(PASS|FAIL|SKIP)\b|Exit|exit code/i.test(l));
  console.log(summary.join("\n") || out.slice(-3000));
  results.push({ label, status: r.status });
}

const runtimeTests = (await readdir(path.join(mirror, "tests/skills/agentify-website/runtime")))
  .filter((n) => n.endsWith(".test.mjs"))
  .map((n) => `tests/skills/agentify-website/runtime/${n}`);
run("Official runtime tests (on this site's runtime)", ["--test", ...runtimeTests]);
run("Official linking Node tests (examples on this site's runtime)", [
  "--test",
  "tests/linking/linking.test.mjs",
]);
if (chromeLinking) {
  run("Official linking Chrome check", ["tests/linking/chrome/run_linking_check.mjs", "--chrome", chrome]);
}

if (keep) console.log(`\nMirror kept at ${mirror}`);
else await rm(mirror, { recursive: true, force: true });
const failed = results.filter((r) => r.status !== 0);
console.log(
  failed.length
    ? `\nFAILED: ${failed.map((r) => r.label).join("; ")}`
    : `\nOK: ${results.length} official suites passed`,
);
process.exit(failed.length ? 1 : 0);
