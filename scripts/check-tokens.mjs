#!/usr/bin/env node
// Checks that UI code uses design tokens only.
//
//   node scripts/check-tokens.mjs
//
// 1. No raw colour literals (#hex, rgb(), hsl(), oklch()) in src/ outside src/styles/tokens.css.
// 2. No arbitrary colour utilities such as bg-[#123456] or text-[rgb(...)].
// 3. Every colour used in a Tailwind utility (bg-*, text-*, border-*, ring-*, outline-*,
//    fill-*, stroke-*, decoration-*, divide-*, placeholder-*, from/via/to-*, accent-*, caret-*,
//    backdrop:bg-*) is a token defined in tokens.css. Because the default palette is reset,
//    an unknown name (e.g. bg-gray-100) would silently produce no style; this catches it.
// 4. If dist/ exists: the built CSS contains no Tailwind default palette (oklch colours or
//    --color-<default>-<shade> variables).

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TOKENS = join(ROOT, "src", "styles", "tokens.css");
const tokenCss = readFileSync(TOKENS, "utf8");
const colors = new Set([...tokenCss.matchAll(/--color-([a-z0-9-]+):/g)].map((m) => m[1]));

const walk = (dir, exts) =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return walk(full, exts);
    return exts.some((e) => name.endsWith(e)) ? [full] : [];
  });

const rel = (f) => relative(ROOT, f).split(sep).join("/");
const problems = [];

// Words after a colour-capable prefix that are NOT colours.
const nonColor = new Set([
  // text-*
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
  "5xl",
  "6xl",
  "left",
  "center",
  "right",
  "justify",
  "start",
  "end",
  "wrap",
  "nowrap",
  "balance",
  "pretty",
  "ellipsis",
  "clip",
  // border-* / outline-* / ring-* / divide-* / decoration-*
  "x",
  "y",
  "t",
  "r",
  "b",
  "l",
  "s",
  "e",
  "solid",
  "dashed",
  "dotted",
  "double",
  "hidden",
  "none",
  "collapse",
  "separate",
  "spacing",
  "inset",
  "offset",
  "from-font",
  "auto",
  "slice",
  "clone",
  // shared
  "inherit",
  "initial",
]);

const utility =
  /(?:^|[\s"'`:])(?:[a-z-]+:)*(?:bg|text|border(?:-[xytrblse])?|ring|ring-offset|outline|fill|stroke|decoration|divide|placeholder|from|via|to|accent|caret)-([a-z][a-z0-9-]*)(?:\/\d+)?(?=$|[\s"'`])/g;

for (const file of walk(join(ROOT, "src"), [".js", ".jsx", ".css"])) {
  if (file === TOKENS) continue;
  const text = readFileSync(file, "utf8");
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    const where = `${rel(file)}:${i + 1}`;
    const code = line.replace(/\/\/.*$/, "");
    // The design-system preview prints hex codes as LABELS next to swatches: rows shaped
    // ["name", "#rrggbb", "role"] are allowed. Anchors such as #logo never match (non-hex letters).
    const isSwatchLabel = /^\s*\["[a-z-]+", "#[0-9A-Fa-f]{6}", "/.test(line);
    if (!isSwatchLabel && /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/.test(code))
      problems.push(`${where}: raw hex colour`);
    if (/\b(?:rgb|rgba|hsl|hsla|oklch|oklab)\(/.test(code)) problems.push(`${where}: raw colour function`);
    if (/-\[(?:#|rgb|hsl|oklch|color:)/.test(code)) problems.push(`${where}: arbitrary colour utility`);
    if (/style=\{\{[^}]*(color|background)/i.test(code)) problems.push(`${where}: inline colour style`);
  });
  if (file.endsWith(".css")) continue;
  for (const m of text.matchAll(utility)) {
    const name = m[1];
    if (
      colors.has(name) ||
      nonColor.has(name) ||
      /^\d/.test(name) ||
      /^(?:offset|opacity)-/.test(name) ||
      /^[xytrblse]-\d/.test(name)
    )
      continue;
    // size-like suffixes (ring-offset-2, border-l-4 handled by prefix); anything else is an unknown colour
    const line = text.slice(0, m.index).split("\n").length;
    problems.push(`${rel(file)}:${line}: unknown colour token "${name}" in "${m[0].trim()}"`);
  }
}

const distAssets = join(ROOT, "dist", "assets");
if (existsSync(distAssets)) {
  for (const file of walk(distAssets, [".css"])) {
    const css = readFileSync(file, "utf8");
    if (/oklch\(/.test(css)) problems.push(`${rel(file)}: contains oklch() (Tailwind default palette)`);
    const defaults = css.match(
      /--color-(?:slate|gray|zinc|neutral|stone|red|orange|yellow|green|blue|indigo|violet|purple|pink|sky|teal|emerald|lime|cyan|fuchsia|rose)-\d{2,3}/g,
    );
    if (defaults)
      problems.push(
        `${rel(file)}: default palette variables ${[...new Set(defaults)].slice(0, 5).join(", ")}`,
      );
    const used = new Set([...css.matchAll(/--color-([a-z0-9-]+)/g)].map((m) => m[1]));
    for (const name of used)
      if (!colors.has(name)) problems.push(`${rel(file)}: --color-${name} is not a design token`);
  }
} else {
  console.log("dist/ not found: built-CSS check skipped (run npm run build first).");
}

if (problems.length) {
  console.error(`FAILED: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`OK: ${colors.size} colour tokens; src/ uses tokens only; built CSS has no default palette.`);
