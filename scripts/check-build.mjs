#!/usr/bin/env node
// Checks the production build on disk (T14):
//
//   npm run build
//   node scripts/check-build.mjs
//
// It reads dist/ only: the files a visitor downloads are complete, production-mode, free of
// development leftovers, and the public files are the ones in public/, byte for byte.

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { reporter } from "./lib/cdp.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const { check, section, finish } = reporter();
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
const rel = (base, f) => path.relative(base, f).split(path.sep).join("/");
const files = walk(dist).map((f) => rel(dist, f));
const read = (f) => readFileSync(path.join(dist, f));
const J = JSON.stringify;
// Size limits for the first page view, gzip. Raise one only with a reason in docs/TESTING.md.
const MAX_ENTRY_JS_KB = 130;
const MAX_CSS_KB = 25;

section("Entry page");
const html = read("index.html").toString();
const refs = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1].slice(1));
check(
  "every file index.html names is in the build",
  refs.length > 2 && refs.every((r) => files.includes(r)),
  J(refs),
);
check(
  "language, title, description and viewport",
  /<html lang="en"/.test(html) &&
    /<title>[^<]+<\/title>/.test(html) &&
    /name="description"/.test(html) &&
    /name="viewport"/.test(html),
);
check("a Content-Security-Policy is built in", /http-equiv="Content-Security-Policy"/.test(html));
check("no inline script", !/<script(?![^>]*\bsrc=)[^>]*>/.test(html));

section("Bundle");
const bundle = files.filter((f) => f.startsWith("assets/") && /\.(js|css)$/.test(f));
const js = bundle.filter((f) => f.endsWith(".js"));
const named = js.flatMap((f) =>
  [
    ...read(f)
      .toString()
      .matchAll(/["'`](?:\.\/|\/?assets\/)([\w-]+\.(?:js|css))["'`]/g),
  ].map((m) => `assets/${m[1]}`),
);
check(
  "every chunk the bundle loads later is in the build",
  named.length > 3 && named.every((n) => files.includes(n)),
  `${new Set(named).size} chunks named`,
);
check(
  "file names carry a content hash",
  bundle.every((f) => /-[\w-]{8}\.(js|css)$/.test(f)),
);
check(
  "no source maps",
  !files.some((f) => f.endsWith(".map")) && !bundle.some((f) => /sourceMappingURL/.test(read(f).toString())),
);
const all = js.map((f) => read(f).toString()).join("\n");
check(
  "React is the production build (no development warnings code)",
  !/react-dom-client\.development|Download the React DevTools/.test(all),
);
check(
  "no Vite dev client, test or fixture code",
  !/@vite\/client|vitest|mock-router|demo-undergraduate/.test(all),
);
const kb = (f) => gzipSync(read(f)).length / 1024;
const entry = refs.filter((r) => /assets\/.*\.js$/.test(r)).reduce((n, f) => n + kb(f), 0);
const css = refs.filter((r) => r.endsWith(".css")).reduce((n, f) => n + kb(f), 0);
check(
  `first JavaScript at most ${MAX_ENTRY_JS_KB} kB gzip`,
  entry > 0 && entry <= MAX_ENTRY_JS_KB,
  `${entry.toFixed(1)} kB`,
);
check(`first CSS at most ${MAX_CSS_KB} kB gzip`, css > 0 && css <= MAX_CSS_KB, `${css.toFixed(1)} kB`);

section("Public files");
const pub = path.join(root, "public");
const publicFiles = walk(pub).map((f) => rel(pub, f));
const differ = publicFiles.filter(
  (f) => !files.includes(f) || !read(f).equals(readFileSync(path.join(pub, f))),
);
check(
  "every file in public/ is in the build unchanged",
  differ.length === 0,
  `${publicFiles.length} files${differ.length ? `; differ: ${J(differ)}` : ""}`,
);
const extra = files.filter((f) => f !== "index.html" && !f.startsWith("assets/") && !publicFiles.includes(f));
check("the build holds nothing else", extra.length === 0, J(extra));
check(
  "no environment, test or editor file",
  !files.some((f) => /(^|\/)(\.env|CLAUDE\.md|tests?\/|node_modules)/.test(f)),
);
const newest = Math.max(...[...walk(path.join(root, "src")), ...walk(pub)].map((f) => statSync(f).mtimeMs));
check(
  "the build is newer than its sources",
  statSync(path.join(dist, "index.html")).mtimeMs >= newest,
  "run npm run build if this fails",
);

process.exit(finish());
