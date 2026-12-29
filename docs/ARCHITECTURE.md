# Architecture

Status: **approved architecture v2**, T1 foundation in place. Sections marked _planned_ are not
built yet.

## 1. Shape

A static website with no application server. Cloudflare Pages (https://somali-opportunity-network.pages.dev, T15) serves files and headers only; `DEPLOYMENT.md` explains why not Vercel.

```
                ┌──────────────────── visitor's browser ────────────────────┐
React UI ──────►│  public/core/<store>.js   (ONE module instance)            │◄── site-actions.js ◄── official runtime
(src/, bundled) │     ▲ curated data module                                  │      (public/, as-is)   (public/runtime/)
                │     └ subscribe() → React re-renders                       │                              │
                └────────────────────────────────────────────────────────────┘                              ▼
                                                                                     LLM router chosen by the visitor
                                                     consent card ──► partner network (other origin), run here
```

## 2. Key decision: what is bundled and what is served as-is

| Code                                             | Location          | Bundled by Vite? | Why                                                                      |
| ------------------------------------------------ | ----------------- | ---------------- | ------------------------------------------------------------------------ |
| React app                                        | `src/`            | yes              | Normal SPA code                                                          |
| Official runtime                                 | `public/runtime/` | **no**           | Copied unchanged. It loads its own modules by relative URL               |
| Shared store + data                              | `public/core/`    | **no**           | The runtime imports the actions module, and through it the store, by URL |
| Agent files (manifest, network, actions, bridge) | `public/`         | **no**           | Read by the runtime and by other sites over HTTP                         |

### Verified in T1

1. **The runtime loads the actions module with a native `import()` of a same-origin URL.**
   `runtime/action-transport.js`, `loadActionModule()`:
   `await import(sameOriginAsset(scope.base, path))`. `sameOriginAsset` refuses another
   origin. So `site-actions.js` must be a real file on our origin, not part of a bundle.
2. **The module instance is keyed by URL.** The skill requires one URL with no `?v=` query
   (`references/site_actions.md` §6, `references/bundle_and_hosting.md` on
   `trusted-types.js`). T1 proved it in headless Chrome, in dev and in `dist`. The React hook,
   a plain page script and the runtime's own `loadActionModule` + `ActionRegistry.execute`
   all got the same store instance (same random id). A change made through any of them
   re-rendered React.
3. **Vite 8 constant-folds a string-literal dynamic import.** It then tries to bundle it, even
   with `/* @vite-ignore */`, and the build fails: `UNRESOLVED_IMPORT ... '/runtime/index.js'`.
   Fix: `src/lib/publicModule.js` builds the absolute URL at runtime
   (`new URL(path, origin + BASE_URL)`) and calls `import()` with it. The absolute URL equals
   the URL public scripts resolve `"/core/..."` to, so the instance is still shared.

## 3. Agent network (T8, see `AGENT_NETWORK.md`)

- Network `somali_opportunity_network`, protocol name `nsdeploy`. Source: `public/somali_opportunity_network.hocon`.
  The official `build_network.mjs` (`npm run build:network`) writes the resolved
  `.network.json` and the discovery files.
- `opportunity_concierge` is the front agent. It understands the request, delegates all
  research, explains the results and saves items (`website_save_opportunity`, with the
  visitor's approval). It has no read tool, so delegation is required.
- `opportunity_researcher` is internal and read-only. It has search, filter, details and
  compare, and judges the Somalia eligibility evidence. It sees only the request the
  concierge writes, never the chat.
- Plain delegation (no AAOSA) with one `request` string parameter, as `network_design.md` recommends.
- There is no `clear_saved_list` action (T7 kept five actions, none irreversible). The runtime's
  write-confirmation gap is closed by the page's own approval dialog (`WEBSITE_ACTIONS.md` §4).

## 3a. Browser runtime and inference (T9, see `LLM_CONFIGURATION.md`)

- `public/site.js` boots the runtime once into a mount the React assistant page attaches and
  detaches; the chat survives navigation. It publishes execution states from the trace and adds
  Stop through the LLM client's `signal`, without changing runtime files.
- Inference is BYOK only: Otari is the published default router, OpenRouter and others through
  the runtime's settings panel. The key stays in this browser and goes only to the selected router.

## 4. Interoperability (T11–T12)

- A bridge shares the public read actions with `callerOrigins: "*"`. Writes are never shared.
- The concierge calls one second-origin partner network, Opportunity Compass
  (`https://opportunity-compass.github.io/opportunity_compass`), after a consent card, with
  `peer_policy: closed` and `allowed_peers` set to its origin. The official `check_partner.mjs`
  passed, so no deployment of our own was needed (`PEER_INTEROPERABILITY.md`).

## 5. Security baseline (T1)

- There are no secrets in the repository. The one server-side secret, for the optional Google
  sign-in, is only in the host's settings (`ACCOUNTS.md`). The visitor's LLM key is held by the runtime in the
  visitor's browser. `.env*` is git-ignored. `.env.example` documents that `VITE_*` values
  are public.
- `public/runtime/` is byte-identical to upstream. `npm run verify:runtime` checks it against
  `runtime.lock.json`. `.gitattributes` marks it `-text`, so git never rewrites its line endings.
- `vercel.json` (draft, verified in the deployment task) adds `Access-Control-Allow-Origin: *` to the
  public agent files. It also adds the official CSP for `runtime/sandbox-worker.js`.

## 6. Decisions log

| #   | Decision                                                                                                                                                                                                                                                                                                                                                    | Reason                                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Implement spec Profile 0.2 (= 0.3 normatively)                                                                                                                                                                                                                                                                                                              | `docs/SPECIFICATION_VERSION.md`                                                                                                                                   |
| D2  | Runtime pinned at `4caf5d0` (upstream main, 2026-12-28; tag `0.2.3` before, and `c664b0f` until 2026-12-19), exported from git blobs                                                                                                                                                                                                                        | The reference clone uses `core.autocrlf=true`, so its checkout has CRLF line endings. Git blobs are the true upstream bytes                                       |
| D3  | Runtime, store and agent files in `public/`; React in `src/`                                                                                                                                                                                                                                                                                                | §2                                                                                                                                                                |
| D4  | `importPublicModule()` helper for public modules                                                                                                                                                                                                                                                                                                            | Vite 8 bundling behaviour, §2.3                                                                                                                                   |
| D5  | ESLint (flat config) + Prettier; both ignore `public/runtime/`                                                                                                                                                                                                                                                                                              | Catch hook/JS mistakes. The runtime must never be reformatted                                                                                                     |
| D6  | No backend for the site and its agents; optional accounts (since 2026-12-19) use one Cloudflare function and a D1 database                                                                                                                                                                                                                                  | Curated static data. Keys stay in the browser. Partners run in the browser                                                                                        |
| D7  | Two agents, education-only MVP                                                                                                                                                                                                                                                                                                                              | Spec §6 needs two agents. `network_design.md` warns against extra agents                                                                                          |
| D8  | Tailwind v4 `@theme static` tokens with the default palette, radii, shadows and breakpoints reset                                                                                                                                                                                                                                                           | Only brand tokens exist; a stray default class produces nothing and `check:tokens` reports it; semantic layer ready for dark mode (docs/DESIGN_SYSTEM.md)         |
| D9  | Fonts self-hosted through Fontsource (OFL)                                                                                                                                                                                                                                                                                                                  | No third-party requests (privacy, CSP `font-src 'self'`)                                                                                                          |
| D10 | Own primitives on native elements (`<dialog>`, `<select>`), no UI library                                                                                                                                                                                                                                                                                   | Fewer dependencies; native focus management and semantics                                                                                                         |
| D11 | React Router 8 (already installed) in data mode: `createBrowserRouter` + lazy routes + `ErrorBoundary` + `HydrateFallback`                                                                                                                                                                                                                                  | One route table; per-page code splitting; route-level loading and error UI without extra libraries                                                                |
| D12 | Enforced layers in `src/` (`check:imports`)                                                                                                                                                                                                                                                                                                                 | Clear component/service boundaries, no circular imports                                                                                                           |
| D13 | `/about` kept separate from `/how-it-works`; `/design-system` added (internal, `noindex`)                                                                                                                                                                                                                                                                   | Follows the T3 brief; keeps the T2 reference sheet reachable for visual and accessibility checks                                                                  |
| D14 | One shared store (`public/core/opportunity-store.js`) in the official page-object shape, plus `subscribe`/`getSnapshot` for React; data in `public/data/opportunities.json`                                                                                                                                                                                 | The runtime's actions and React must share one instance (T5, `STATE_MANAGEMENT.md`)                                                                               |
| D15 | Five `local-only` website actions in `public/site-actions.js` (4 `read`, `save_opportunity` `write`), registered by `agent-manifest.json`; writes need the visitor's approval in the page's own dialog                                                                                                                                                      | Real capabilities for agents with the official mechanism; closes the runtime's write-confirmation gap without patching it (T7, `WEBSITE_ACTIONS.md`)              |
| D16 | Two-agent network: front `opportunity_concierge` (delegates, explains, saves) + read-only `opportunity_researcher`; built with the official `build_network.mjs`                                                                                                                                                                                             | `network_design.md` "separate permissions" test, as in the guesthouse example; T8, `AGENT_NETWORK.md`                                                             |
| D17 | Official runtime booted by `public/site.js` into the React page; BYOK with Otari as default, OpenRouter offered; site-level Stop via `AbortSignal`                                                                                                                                                                                                          | Runtime unchanged (`verify:runtime`); spec §4 BYOK; the runtime has no turn cancel; T9, `LLM_CONFIGURATION.md`                                                    |
| D18 | Content-Security-Policy as a build-time meta tag (`vite.config.js`): `script-src 'self'`, Trusted Types `agentify-website`, `connect-src 'self' https:` plus loopback                                                                                                                                                                                       | Spec §4 "Threat boundary" (SHOULD), skill "Static hosting"; a meta tag works on any host and makes every local browser test run under it; T11                     |
| D19 | One partner, Opportunity Compass, declared as `linking.md` says; one partner list (`public/core/partner-sites.js`) for the page panel and the `get_partner_sites` read; CSP `frame-src` built from `allowed_peers`                                                                                                                                          | Spec §3.2, §4, §6 and `linking.md`; an independent team's site, relevant to learners, sharing a read with every site; its bridge needs a frame on its origin; T12 |
| D20 | Security headers in `vercel.json` (`frame-ancestors 'none'` and `X-Frame-Options: DENY` on every path but `/bridge/`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP); data links only on public host names; test browsers without extensions                                                                                                     | T13 threat model: clickjacking of consent and approval, links into the visitor's network; the bridge must stay frameable for partners                             |
| D21 | Security guards in `site.js`, around the runtime and never inside it: the Stop and key-hiding guard wraps the runtime's model client class (every client, partners' too), trace events are filtered through `core/redact.js`, partner requests go through a time-limited fetch, a 2-minute turn limit, an explained empty answer, a 2,000-character message | T13 findings SEC-05/06/07/09/14 are in runtime behaviour, but `public/runtime/` must stay byte-identical to upstream (`verify:runtime`)                           |
