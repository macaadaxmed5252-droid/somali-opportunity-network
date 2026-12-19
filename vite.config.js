import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
import { dirname, posix } from "node:path";

// The page's Content-Security-Policy (spec §4 "Threat boundary": the visitor's key is in this
// origin's storage, so only this site's own scripts may run). Built pages only: the dev
// server needs inline scripts for hot reload.
// - script-src 'self' with Trusted Types: no inline or third-party script, and every HTML
//   write goes through the runtime's one policy, agentify-website (bundle_and_hosting.md).
// - style-src 'unsafe-inline': the runtime adds its own <style> element and style properties.
// - connect-src https: the visitor chooses the AI provider; loopback http for a router on the
//   visitor's own computer. Nothing else.
// - frame-src: this site, plus each partner origin in agent-manifest.json allowed_peers. The
//   official runtime runs a partner's shared reads in a hidden frame on the partner's origin
//   (runtime/action-transport.js); every other origin stays blocked.
const MANIFEST = JSON.parse(readFileSync(new URL("./public/agent-manifest.json", import.meta.url), "utf8"));
export const PARTNER_ORIGINS = (MANIFEST.allowed_peers || []).map((peer) => {
  const url = new URL(peer);
  if (url.protocol !== "https:" || url.origin !== peer)
    throw new Error(`allowed_peers: ${peer} is not an https origin`);
  return url.origin;
});
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
  ["frame-src 'self'", ...PARTNER_ORIGINS].join(" "),
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "require-trusted-types-for 'script'",
  "trusted-types agentify-website",
].join("; ");

// The assistant's module graph: public/site.js and the official runtime it boots, found by
// following their static imports. When the assistant page mounts, the app preloads them all
// at once (services/assistantClient.js), so a cold load is one round of requests, not one per
// import level. The challenge's Stage 1 check gives a page 15 seconds to show its chat.
const STATIC_IMPORT =
  /(?:^|[\n;])\s*(?:import|export)\s[^'"`;]*?from\s*["'](\.{1,2}\/[^"']+)["']|(?:^|[\n;])\s*import\s*["'](\.{1,2}\/[^"']+)["']/g;
export function assistantModules(roots = ["/site.js", "/runtime/index.js"]) {
  const seen = new Set();
  const queue = [...roots];
  while (queue.length) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    const source = readFileSync(new URL(`./public${path}`, import.meta.url), "utf8");
    for (const match of source.matchAll(STATIC_IMPORT)) {
      const target = posix.normalize(posix.join(dirname(path), match[1] || match[2]));
      if (!seen.has(target)) queue.push(target);
    }
  }
  return [...seen];
}

const contentSecurityPolicy = {
  name: "son-content-security-policy",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: { "http-equiv": "Content-Security-Policy", content: CONTENT_SECURITY_POLICY },
      injectTo: "head-prepend",
    },
  ],
};

// /api/* on the dev and preview servers: the account code itself (server/accounts.js) with no
// database or Google settings, so it answers exactly as a live site without accounts set up
// ("unavailable"). Live, Cloudflare runs the same code as a Pages Function.
async function localApi(req, res, next) {
  if (!req.url.startsWith("/api/")) return next();
  try {
    const { handleApi } = await import("./server/accounts.js");
    // SON_LOCAL_ACCOUNTS=signed-out shows the signed-out account card locally (checks and
    // screenshots); no database is reached without a session cookie.
    const env =
      process.env.SON_LOCAL_ACCOUNTS === "signed-out"
        ? { DB: {}, GOOGLE_CLIENT_ID: "local", GOOGLE_CLIENT_SECRET: "local" }
        : {};
    const response = await handleApi(new Request(`http://localhost${req.url}`, { method: req.method }), env);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(await response.text());
  } catch (error) {
    next(error);
  }
}
const localAccountsApi = {
  name: "son-local-accounts-api",
  configureServer: (server) => void server.middlewares.use(localApi),
  configurePreviewServer: (server) => void server.middlewares.use(localApi),
};

// Files in public/ (the official runtime, the shared store in public/core/, and later the
// agent files) are served and copied as-is, never bundled: the runtime loads the site's
// actions module by URL with a native import(), so those modules must exist as real files.
export default defineConfig({
  plugins: [react(), tailwindcss(), contentSecurityPolicy, localAccountsApi],
  define: {
    "import.meta.env.SON_ASSISTANT_MODULES": JSON.stringify(assistantModules()),
  },
  build: {
    target: "es2022",
  },
});
