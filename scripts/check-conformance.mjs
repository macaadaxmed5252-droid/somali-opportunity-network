#!/usr/bin/env node
// Runs the challenge's official Stage 1 conformance check (conformance/check_site.mjs in the
// reference repository next to this project) on this site. Judges run the same script on
// every submission after submissions close.
//
//   npm run check:conformance                       the live site's assistant page
//   npm run check:conformance -- <url> [options]    another URL; options go to check_site.mjs,
//                                                   such as --scripted-only or --chrome <path>
//
// With no --chrome option, CHROME_PATH or CHROME is used when set. The real model request
// needs a key in the environment (see the reference conformance/README.md, "Keys"); with no
// key set, the check skips that request and says so.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = join(ROOT, "..", "agentic-web-reference", "conformance", "check_site.mjs");
const DEFAULT_URL = "https://somali-opportunity-network.pages.dev/assistant";

if (!existsSync(CHECK)) {
  console.error(`Official check not found at ${CHECK}. Clone agentic-web next to this project.`);
  process.exit(2);
}

const args = process.argv.slice(2);
if (!args.some((arg) => /^https?:\/\//.test(arg))) args.push(DEFAULT_URL);
const chrome = process.env.CHROME_PATH || process.env.CHROME;
if (chrome && !args.includes("--chrome")) args.unshift("--chrome", chrome);

const run = spawnSync(process.execPath, [CHECK, ...args], {
  cwd: dirname(dirname(CHECK)),
  stdio: "inherit",
});
process.exit(run.status ?? 2);
