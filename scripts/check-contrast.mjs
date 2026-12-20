#!/usr/bin/env node
// Checks WCAG 2.x contrast for every foreground/background pair the design system uses, in
// both themes: dark (the default, @theme) and light (the :root[data-theme="light"] block, whose
// values replace the semantic tokens they name).
// Colours are read from src/styles/tokens.css (aliases such as var(--color-ivory) are
// resolved), so changing a token re-checks every pair that depends on it.
//
//   node scripts/check-contrast.mjs
//
// Thresholds: 4.5 normal text (1.4.3 AA), 3.0 large/bold text and UI components or
// focus indicators (1.4.3 large, 1.4.11). Exit 1 if any pair fails.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(join(ROOT, "src", "styles", "tokens.css"), "utf8");

const LIGHT_BLOCK = /:root\[data-theme="light"\]\s*\{([^}]*)\}/;
const tokens = (text) =>
  Object.fromEntries([...text.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const dark = tokens(css.replace(LIGHT_BLOCK, ""));
const lightBlock = css.match(LIGHT_BLOCK);
if (!lightBlock) throw new Error('tokens.css has no :root[data-theme="light"] block');
const themes = [
  ["dark", dark],
  ["light", { ...dark, ...tokens(lightBlock[1]) }],
];
let raw = dark;

function resolve(name, seen = new Set()) {
  if (seen.has(name)) throw new Error(`Alias cycle at --color-${name}`);
  seen.add(name);
  const value = raw[name];
  if (value === undefined) throw new Error(`Unknown token --color-${name}`);
  const alias = value.match(/^var\(--color-([a-z0-9-]+)\)$/);
  if (alias) return resolve(alias[1], seen);
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`--color-${name} is not a #rrggbb value: ${value}`);
  return value;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const TEXT = 4.5;
// Pairs that only occur inside a band (.on-inverse). Bands stay dark in both themes: base.css
// gives them the dark values of the semantic tokens, so these pairs are measured with those.
const BAND = "band";
const LARGE_OR_UI = 3;

// [foreground, background, minimum, where it is used]
const pairs = [
  // Body and headings on the page and on panels (Brand 3: the whole site is dark)
  ["ink", "canvas", TEXT, "body text on page"],
  ["ink", "surface", TEXT, "body text in cards/inputs"],
  ["ink", "sunken", TEXT, "text in wells"],
  ["ink-strong", "canvas", TEXT, "headings on page"],
  ["ink-strong", "surface", TEXT, "headings in cards"],
  ["ink-strong", "sunken", TEXT, "neutral badge, ghost hover"],
  ["ink-muted", "canvas", TEXT, "metadata on page"],
  ["ink-muted", "surface", TEXT, "metadata/placeholder in cards and inputs"],
  ["ink-muted", "sunken", 3, "disabled button text (exempt; kept legible)"],
  ["ink", "sunken", TEXT, "body text on sunken panels"],
  ["warning", "surface", TEXT, "'days left' on cards"],
  ["warning", "canvas", TEXT, "'days left' on page"],
  ["on-action", "action", TEXT, "selected category chip, user message"],
  ["ink-accent", "canvas", TEXT, "accent text on page"],
  ["ink-accent", "surface", TEXT, "accent text in cards"],
  ["action", "canvas", TEXT, "links on page"],
  ["action-hover", "canvas", TEXT, "hovered links"],
  // Dark bands
  ["ink-inverse", "inverse", TEXT, "text on header/footer/hero"],
  ["ink-inverse-muted", "inverse", TEXT, "secondary text on dark band"],
  ["ink-inverse-accent", "inverse", TEXT, "accent text on dark band"],
  ["ink-inverse", "inverse-raised", TEXT, "nav hover"],
  ["ink-inverse-accent", "inverse-raised", TEXT, "current nav item on hover"],
  ["ink-inverse-muted", "inverse-raised", TEXT, "hint text in the home search panel"],
  ["focus-inverse", "inverse-raised", 3, "focus ring inside the home search panel"],
  ["line-strong", "surface", 3, "input and chip borders (non-text contrast)"],
  // Buttons
  ["on-action", "action", TEXT, "primary button"],
  ["on-action", "action-hover", TEXT, "primary button hover"],
  ["on-highlight", "highlight", TEXT, "accent button"],
  ["on-highlight", "highlight-hover", TEXT, "accent button hover"],
  ["on-danger", "danger", TEXT, "danger button"],
  ["on-danger", "danger-hover", TEXT, "danger button hover"],
  ["tag", "sunken", TEXT, "tags and badges on pills"],
  ["tag", "surface", TEXT, "tags and badges on cards"],
  ["ink-accent", "inverse-raised", TEXT, "lime text on slate (search bar, raised items)", BAND],
  ["ink-muted", "sunken", TEXT, "small text on category pills"],
  // Status
  ["success", "success-tint", TEXT, "success badge/alert title"],
  ["danger", "danger-tint", TEXT, "error badge/alert title"],
  ["warning", "warning-tint", TEXT, "warning badge/alert title"],
  ["info", "info-tint", TEXT, "info badge/alert title"],
  ["ink", "success-tint", TEXT, "alert body"],
  ["ink", "danger-tint", TEXT, "alert body"],
  ["ink", "warning-tint", TEXT, "alert body"],
  ["ink", "info-tint", TEXT, "alert body"],
  ["ink-strong", "warning-tint", TEXT, "accent badge"],
  ["danger", "surface", TEXT, "field error text"],
  ["danger", "canvas", TEXT, "field error text on page"],
  // Non-text: controls and focus (WCAG 1.4.11)
  ["line-strong", "surface", LARGE_OR_UI, "input/select border"],
  ["line-strong", "canvas", LARGE_OR_UI, "secondary button border"],
  ["danger", "surface", LARGE_OR_UI, "invalid input border"],
  ["focus", "canvas", LARGE_OR_UI, "focus ring on page"],
  ["focus", "surface", LARGE_OR_UI, "focus ring in cards/dialogs"],
  ["focus-inverse", "inverse", LARGE_OR_UI, "focus ring on dark band"],
  // The ring has a 2px outline-offset, so around a lime button it sits on the page, not the button.
  ["focus", "inverse", LARGE_OR_UI, "focus ring around accent button (2px offset, on the band)", BAND],
  ["line-strong", "sunken", LARGE_OR_UI, "control border on a pill"],
];

let failed = 0;
for (const [theme, values] of themes) {
  raw = values;
  console.log(`\n${theme} theme\nratio  min  result  foreground → background  (use)`);
  for (const [fg, bg, min, use, where] of pairs) {
    raw = where === BAND ? dark : values;
    const r = ratio(resolve(fg), resolve(bg));
    const ok = r >= min;
    if (!ok) failed++;
    console.log(
      `${r.toFixed(2).padStart(5)}  ${min.toFixed(1)}  ${ok ? "pass" : "FAIL"}    ${fg} (${resolve(fg)}) → ${bg} (${resolve(bg)})  (${use})`,
    );
  }
}

// Documented exclusions (dark theme): pairs the design system must never use for text.
raw = dark;
const forbidden = [
  ["on-action", "canvas", "charcoal on charcoal: text on lime fills only"],
  [
    "line",
    "canvas",
    "slate on charcoal: decorative lines and card edges only, never text or control borders",
  ],
  ["glow-green", "canvas", "dark greens: glows and circuit lines only, never text"],
  ["circuit", "canvas", "dark greens: glows and circuit lines only, never text"],
];
for (const [fg, bg, note] of forbidden) {
  console.log(
    `${ratio(resolve(fg), resolve(bg)).toFixed(2).padStart(5)}  n/a  excluded ${fg} → ${bg}: ${note}`,
  );
}

console.log(
  failed
    ? `\nFAILED: ${failed} of ${pairs.length * themes.length} pairs`
    : `\nOK: all ${pairs.length} pairs pass in both themes (${pairs.length * themes.length} checks)`,
);
process.exit(failed ? 1 : 0);
