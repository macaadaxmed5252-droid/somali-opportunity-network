#!/usr/bin/env node
// Verifies that public/runtime/ is an unchanged copy of the official agentify-website
// runtime at the pinned upstream commit recorded in runtime.lock.json.
//
//   node scripts/verify-runtime.mjs            verify the copy against the lock
//                                              (and against upstream git, if the
//                                              reference clone is next to this project)
//   node scripts/verify-runtime.mjs --write    (re)create the lock from upstream git blobs
//
// Hashes are SHA-256 over the exact bytes. Upstream bytes come from `git show
// <commit>:<path>`, which returns the stored blob with no line-ending conversion.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const COPY_DIR = join(ROOT, "public", "runtime");
const LOCK_PATH = join(ROOT, "runtime.lock.json");
const REFERENCE_DIR = resolve(ROOT, "..", "agentic-web-reference");
const UPSTREAM = {
  repository: "https://github.com/cognizant-ai-labs/agentic-web",
  commit: "c664b0f2a7b8bb9a7d2a82468dfe474c4725001a",
  path: "skills/agentify-website/runtime",
};

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function listFiles(base, dir = base) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(base, full));
    else out.push(relative(base, full).split(sep).join("/"));
  }
  return out.sort();
}

function treeHash(files) {
  const lines = Object.keys(files)
    .sort()
    .map((name) => `${files[name]}  ${name}\n`)
    .join("");
  return sha256(Buffer.from(lines, "utf8"));
}

function git(args, options = {}) {
  return execFileSync("git", ["-C", REFERENCE_DIR, ...args], { maxBuffer: 64 * 1024 * 1024, ...options });
}

function upstreamFiles() {
  if (!existsSync(join(REFERENCE_DIR, ".git"))) return null;
  const names = git(["ls-tree", "-r", "--name-only", UPSTREAM.commit, "--", UPSTREAM.path], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  const files = {};
  for (const name of names) {
    const rel = name.slice(UPSTREAM.path.length + 1);
    files[rel] = sha256(git(["show", `${UPSTREAM.commit}:${name}`]));
  }
  return files;
}

function compare(label, expected, actual) {
  const problems = [];
  for (const name of Object.keys(expected)) {
    if (!(name in actual)) problems.push(`missing in ${label}: ${name}`);
    else if (expected[name] !== actual[name]) problems.push(`hash differs in ${label}: ${name}`);
  }
  for (const name of Object.keys(actual))
    if (!(name in expected)) problems.push(`extra in ${label}: ${name}`);
  return problems;
}

if (process.argv.includes("--write")) {
  const files = upstreamFiles();
  if (!files) {
    console.error(`Reference clone not found at ${REFERENCE_DIR}; cannot write the lock.`);
    process.exit(1);
  }
  const lock = {
    upstream: UPSTREAM,
    algorithm: "sha256",
    fileCount: Object.keys(files).length,
    treeSha256: treeHash(files),
    files,
  };
  writeFileSync(LOCK_PATH, JSON.stringify(lock, null, 2) + "\n");
  console.log(`Wrote runtime.lock.json: ${lock.fileCount} files, tree ${lock.treeSha256}`);
  process.exit(0);
}

const lock = JSON.parse(readFileSync(LOCK_PATH, "utf8"));
const copy = Object.fromEntries(
  listFiles(COPY_DIR).map((name) => [name, sha256(readFileSync(join(COPY_DIR, name)))]),
);
const problems = compare("public/runtime", lock.files, copy);
if (treeHash(lock.files) !== lock.treeSha256)
  problems.push("runtime.lock.json treeSha256 does not match its file list");

console.log(`Upstream: ${lock.upstream.repository} @ ${lock.upstream.commit} (${lock.upstream.path})`);
console.log(`Lock:     ${lock.fileCount} files, tree ${lock.treeSha256}`);
console.log(`Copy:     ${Object.keys(copy).length} files, tree ${treeHash(copy)}`);

const upstream = upstreamFiles();
if (upstream) {
  problems.push(...compare("lock vs upstream git", upstream, lock.files));
  console.log(`Upstream git blobs: ${Object.keys(upstream).length} files, tree ${treeHash(upstream)}`);
} else {
  console.log("Upstream git check skipped: reference clone not found (lock check still applies).");
}

if (problems.length) {
  console.error(`FAILED: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("OK: public/runtime is byte-identical to the pinned upstream runtime.");
