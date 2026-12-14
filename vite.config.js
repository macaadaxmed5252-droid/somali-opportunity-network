import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The page's Content-Security-Policy (spec §4 "Threat boundary": the visitor's key is in this
// origin's storage, so only this site's own scripts may run). Built pages only: the dev
// server needs inline scripts for hot reload.
// - script-src 'self' with Trusted Types: no inline or third-party script, and every HTML
//   write goes through the runtime's one policy, agentify-website (bundle_and_hosting.md).
// - style-src 'unsafe-inline': the runtime adds its own <style> element and style properties.
// - connect-src https: the visitor chooses the AI provider; loopback http for a router on the
//   visitor's own computer. Nothing else.
// - frame-src 'self': this network calls no partner site; add a partner's origin with it.
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
  "frame-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "require-trusted-types-for 'script'",
  "trusted-types agentify-website",
].join("; ");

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

// Files in public/ (the official runtime, the shared store in public/core/, and later the
// agent files) are served and copied as-is, never bundled: the runtime loads the site's
// actions module by URL with a native import(), so those modules must exist as real files.
export default defineConfig({
  plugins: [react(), tailwindcss(), contentSecurityPolicy],
  build: {
    target: "es2022",
  },
});
