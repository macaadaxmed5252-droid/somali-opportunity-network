// A local static server that applies this site's vercel.json the way Vercel does, so the
// security headers can be tested in a browser before deployment (T13). It is a test double,
// not Vercel: each "source" is read as a regular expression over the whole path (Vercel's
// patterns here are plain regular expressions), every matching rule adds its headers and a
// later rule replaces the same header from an earlier one (names in lower case), and a path with no file
// goes through the rewrites, or answers 404. The real host is checked with --site (T15).

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".hocon": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

/** The headers vercel.json gives a path. */
export function headersFor(config, pathname) {
  const out = {};
  for (const rule of config.headers || []) {
    if (new RegExp(`^${rule.source}$`).test(pathname))
      for (const { key, value } of rule.headers) out[key.toLowerCase()] = value;
  }
  return out;
}

/** Serves `root` on 127.0.0.1:`port` with vercel.json's headers and rewrites. */
export async function startVercelStatic(root, config, port = 0) {
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url, "http://x").pathname;
    const base = path.resolve(root);
    // Each segment is decoded on its own, as a static host does: an encoded "/" or "\\" or a
    // ".." segment names no file, so the path falls through to the rewrite.
    const segments = pathname.split("/").map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return null;
      }
    });
    const unsafe = segments.some((s) => s === null || s === ".." || /[\\/]/.test(s));
    let file = path.join(base, ...segments.filter(Boolean));
    let found;
    try {
      if (unsafe || (file !== base && !file.startsWith(base + path.sep))) throw new Error("no such file");
      const info = await stat(file);
      if (info.isDirectory()) file = path.join(file, "index.html");
      found = (await stat(file)).isFile();
    } catch {
      found = false;
    }
    if (!found) {
      const rewrite = (config.rewrites || []).find((r) => new RegExp(`^${r.source}$`).test(pathname));
      if (!rewrite) {
        res.writeHead(404, {
          ...headersFor(config, pathname),
          "Content-Type": "text/plain; charset=utf-8",
        });
        return res.end("Not found");
      }
      file = path.join(base, rewrite.destination);
    }
    const body = await readFile(file);
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      ...headersFor(config, pathname),
    });
    res.end(req.method === "HEAD" ? undefined : body);
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/**
 * The site a suite tests: the deployed one with `--site https://…` on the command line (T15),
 * otherwise `root` served locally as above.
 */
export async function openSite(root, config) {
  const at = process.argv.indexOf("--site");
  if (at < 0) return startVercelStatic(root, config);
  const { origin, protocol } = new URL(process.argv[at + 1]);
  if (protocol !== "https:") throw new Error("--site needs an https address");
  return { url: origin, close: async () => {} };
}
