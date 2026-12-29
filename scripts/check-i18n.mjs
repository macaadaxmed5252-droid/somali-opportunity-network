// T20: every English text the page shows has a Somali translation.
//   1. Every t("…") / tr("…") text in src/ has an entry in src/lib/locales/so.js.
//   2. Labels kept as data in src/config/ (categories, filters, navigation) have entries too.
//   3. No visible English is left unwrapped in JSX: text between tags, and the aria-label,
//      title, placeholder and alt attributes (a heuristic; the design-system pages are skipped).
//   4. Entries nobody uses fail the check too: every entry must match a text in src/, or a
//      message made in public/core (readiness reasons, next steps, profile refusals, partner
//      text) or src/services, which the page translates when it shows them.
// Names stay in English on purpose (the site, the agents, the official runtime's buttons): KEEP.
// Run: npm run check:i18n
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SO = (await import(pathToFileURL(path.join(root, "src/lib/locales/so.js")))).default;
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
const files = walk(path.join(root, "src")).filter((f) => /\.(jsx?|mjs)$/.test(f) && !f.includes("locales"));
const rel = (f) => path.relative(root, f).replaceAll("\\", "/");
const SKIP = /src\/(app\/|design-system\/|pages\/DesignSystemPage\.jsx)/;
const KEEP = new Set([
  "Somali Opportunity Network",
  "Somali Opportunity",
  "Network",
  "Concierge",
  "Researcher",
  "Opportunity Concierge",
  "Opportunity Researcher",
  "Connect with OpenRouter",
  "Connect with Otari (US)",
  "(EU)",
  "Save and start",
]);
// Messages made outside components, shown through t(): any string or template in these files.
const DYNAMIC_SOURCES = [
  "public/core/readiness.js",
  "public/core/plan-store.js",
  "public/core/profile-store.js",
  "public/core/partner-sites.js",
  "public/core/opportunity-schema.js",
  "src/services/profilePhoto.js",
];
// Entries for texts public/core builds from parts (readiness.js: `${n} ${"year"|"years"}`;
// plan-store.js: `Prepare: ${name}${" (and N more)"}.`), so no single literal shows them.
const BUILT = new Set(["{n} years", "{n} year", "Prepare: {doc} (and {n} more).", "Prepare: {doc}."]);
const shape = (text) => text.replace(/\$\{[^}]*\}|\{\w+\}/g, "{}");

const used = new Map(); // text -> first file
const problems = [];
// A string literal: "…" or '…' with escapes, or `…` without ${}.
const LITERAL = String.raw`"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|\`((?:[^\`\\$]|\\.)*)\``;
const CALL = new RegExp(String.raw`\b(?:t|tr)\(\s*(?:${LITERAL})`, "g");
const unescape = (s) => s.replace(/\\(.)/g, "$1");

for (const file of files) {
  const code = readFileSync(file, "utf8");
  for (const m of code.matchAll(CALL)) {
    const text = unescape(m[1] ?? m[2] ?? m[3]);
    if (!used.has(text)) used.set(text, rel(file));
  }
  if (!file.endsWith(".jsx") || SKIP.test(rel(file))) continue;
  const lines = code.split("\n");
  lines.forEach((line, i) => {
    const where = `${rel(file)}:${i + 1}`;
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    // Text directly inside JSX on its own line, or between > and <.
    const own = line.match(
      /^\s+([A-Z][A-Za-z'’,.:;!?()–—-]*(?:\s+[A-Za-z0-9'’,.:;!?()–—“”"-]+)+[.?!:]?)\s*$/,
    );
    const keep = (text) => KEEP.has(text.replace(/[,.]$/, "")) || text in SO;
    if (
      own &&
      !keep(own[1]) &&
      !/^(import|export|return|const|let|if|else|for|while|case|default|await|throw)\b/.test(own[1]) &&
      !/[=;{}]/.test(own[1])
    )
      problems.push(`${where}: text not translated: "${own[1].slice(0, 60)}"`);
    for (const m of line.matchAll(/>\s*([A-Z][a-z]+(?:[ ,.'’:;!?-]+[A-Za-z]+)+[.?!]?)\s*</g))
      if (!keep(m[1])) problems.push(`${where}: text not translated: "${m[1].slice(0, 60)}"`);
    // A literal prop the component translates itself (such as FormStep's title) is an entry.
    for (const m of line.matchAll(
      /\b(aria-label|title|placeholder|alt|label|description|lead|text)="([A-Z][^"]*[a-z][^"]*)"/g,
    ))
      if (!keep(m[2])) problems.push(`${where}: ${m[1]} not translated: "${m[2].slice(0, 60)}"`);
  });
}

// Labels kept as data: every string under label/plural/description/text in src/config.
const config = [];
const collect = (value) => {
  if (Array.isArray(value)) value.forEach(collect);
  else if (value && typeof value === "object")
    for (const [key, v] of Object.entries(value)) {
      if (typeof v === "string" && ["label", "plural", "description", "text"].includes(key)) config.push(v);
      else collect(v);
    }
};
for (const name of ["opportunities.js", "site.js"]) {
  const mod = await import(pathToFileURL(path.join(root, "src/config", name)));
  for (const [key, value] of Object.entries(mod)) {
    if (/^(COST_TYPES|CERTIFICATE_TYPES)$/.test(key)) config.push(...Object.values(value));
    else collect(value);
  }
}
for (const text of config) if (!used.has(text)) used.set(text, "src/config");

const missing = [...used].filter(([text]) => !(text in SO) && !KEEP.has(text));
for (const [text, file] of missing) problems.push(`${file}: no Somali for "${text.slice(0, 70)}"`);

// Every literal in src/ and the dynamic sources, as written ("…", '…', `…` with ${} as {}).
const literals = new Set();
const ANY = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;
for (const file of [...files, ...DYNAMIC_SOURCES.map((f) => path.join(root, f))])
  for (const m of readFileSync(file, "utf8").matchAll(ANY)) {
    const text = unescape(m[1] ?? m[2] ?? m[3]);
    literals.add(text);
    literals.add(shape(text));
  }
const unused = Object.keys(SO).filter(
  (k) => !used.has(k) && !BUILT.has(k) && !literals.has(k) && !literals.has(shape(k)),
);
for (const k of unused) problems.push(`src/lib/locales/so.js: entry no page text uses: "${k.slice(0, 70)}"`);
const empty = Object.entries(SO).filter(
  ([k, v]) => typeof v !== "string" || (!v.trim() && k.trim().length > 4),
);
for (const [k] of empty) problems.push(`src/lib/locales/so.js: empty Somali for "${k.slice(0, 70)}"`);
const holes = Object.entries(SO).filter(
  ([k, v]) =>
    [...k.matchAll(/\{(\w+)\}/g)]
      .map((m) => m[1])
      .sort()
      .join() !==
    [...v.matchAll(/\{(\w+)\}/g)]
      .map((m) => m[1])
      .sort()
      .join(),
);
for (const [k] of holes) problems.push(`src/lib/locales/so.js: placeholders differ for "${k.slice(0, 70)}"`);

console.log(`${used.size} texts in t() calls and config, ${Object.keys(SO).length} Somali entries.`);
if (problems.length) {
  console.log(`FAILED: ${problems.length} problem(s)`);
  for (const p of problems.slice(0, 400)) console.log(`  - ${p}`);
  process.exit(1);
}
console.log("OK: every text the page shows has a Somali translation.");
