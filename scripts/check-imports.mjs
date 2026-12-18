#!/usr/bin/env node
// Enforces the src/ layer boundaries and finds circular imports.
//
//   node scripts/check-imports.mjs
//
// Layers and what each may import (see docs/FILE_STRUCTURE.md). Lower layers never import
// higher ones, so features cannot tangle and cycles cannot form across layers.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");

// layer → layers it may import from (besides itself)
const ALLOWED = {
  lib: [],
  config: [],
  styles: [],
  services: ["lib", "config"],
  hooks: ["lib", "config", "services"],
  "components/ui": ["components/brand", "lib"],
  "components/brand": ["lib"],
  "components/layout": ["components/ui", "components/brand", "hooks", "config", "lib"],
  "components/opportunity": ["components/ui", "components/brand", "hooks", "config", "lib"],
  "components/illustrations": ["components/opportunity", "components/brand", "hooks", "config", "lib"],
  "design-system": ["components/ui", "components/brand", "components/layout", "hooks", "lib", "config"],
  pages: [
    "components/ui",
    "components/opportunity",
    "components/illustrations",
    "components/brand",
    "components/layout",
    "design-system",
    "hooks",
    "services",
    "config",
    "lib",
  ],
  layouts: ["components/ui", "components/brand", "components/layout", "hooks", "config", "lib"],
  app: ["layouts", "pages", "components/ui", "components/layout", "lib", "config"],
  entry: ["app", "styles"],
};
// Inside these layers, files must not import each other (pages stay independent), except the
// listed pairs.
const NO_SIBLINGS = { pages: [["pages/RouteErrorPage.jsx", "pages/NotFoundPage.jsx"]] };

const layerOf = (rel) => {
  if (!rel.includes("/")) return rel === "main.jsx" || rel === "index.css" ? "entry" : null;
  if (rel.startsWith("components/")) return rel.split("/").slice(0, 2).join("/");
  return rel.split("/")[0];
};

const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const f = join(dir, n);
    return statSync(f).isDirectory() ? walk(f) : /\.(jsx?|css)$/.test(n) ? [f] : [];
  });

const toRel = (f) => relative(SRC, f).split(sep).join("/");
const files = walk(SRC);
const graph = new Map();
const problems = [];

for (const file of files) {
  const rel = toRel(file);
  const layer = layerOf(rel);
  if (!layer || !(layer in ALLOWED)) problems.push(`${rel}: not in a known layer`);
  // Strip comments so import examples in documentation are not read as imports.
  const text = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'])\/\/.*$/gm, "$1");
  const specs = [
    ...text.matchAll(/(?:import|export)\s[^'"]*?from\s*["']([^"']+)["']/g),
    ...text.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g),
    ...text.matchAll(/@import\s+["']([^"']+)["']/g),
  ].map((m) => m[1]);
  const deps = [];
  for (const spec of specs) {
    if (!spec.startsWith(".")) continue; // packages
    let target = resolve(dirname(file), spec);
    if (!existsSync(target) && existsSync(`${target}.js`)) target = `${target}.js`;
    if (existsSync(target) && statSync(target).isDirectory()) target = join(target, "index.js");
    if (!existsSync(target)) {
      problems.push(`${rel}: cannot resolve "${spec}"`);
      continue;
    }
    const targetRel = toRel(target);
    deps.push(targetRel);
    const targetLayer = layerOf(targetRel);
    if (targetLayer !== layer && !(ALLOWED[layer] || []).includes(targetLayer))
      problems.push(`${rel} (${layer}) must not import ${targetRel} (${targetLayer})`);
    if (
      targetLayer === layer &&
      NO_SIBLINGS[layer] &&
      !NO_SIBLINGS[layer].some(([a, b]) => a === rel && b === targetRel)
    )
      problems.push(`${rel} must not import sibling ${targetRel}`);
  }
  graph.set(rel, deps);
}

// Cycle detection (depth-first search with colours).
const state = new Map();
const stack = [];
function visit(node) {
  state.set(node, "active");
  stack.push(node);
  for (const dep of graph.get(node) || []) {
    if (state.get(dep) === "active")
      problems.push(`circular import: ${[...stack.slice(stack.indexOf(dep)), dep].join(" → ")}`);
    else if (!state.has(dep)) visit(dep);
  }
  stack.pop();
  state.set(node, "done");
}
for (const node of graph.keys()) if (!state.has(node)) visit(node);

if (problems.length) {
  console.error(`FAILED: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
const edges = [...graph.values()].reduce((n, d) => n + d.length, 0);
console.log(
  `OK: ${graph.size} files, ${edges} internal imports, layer rules respected, no circular imports.`,
);
