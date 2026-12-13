# Architecture

Status: **approved architecture v2**, T1 foundation in place. Sections marked _planned_ are not
built yet.

## 1. Shape

A static website with no application server. Vercel (planned) serves files and headers only.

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

## 3. Agent network (_planned_; the website actions it uses exist since T7, see `WEBSITE_ACTIONS.md`)

- Network `somali_opportunity_network`, protocol name `nsdeploy`.
- `opportunity_concierge` is the front agent. It understands the request, delegates research,
  explains results, saves items and updates the page. It calls a partner only after consent.
- `opportunity_researcher` is internal. It holds the read-only website actions: search/filter,
  get details (also used to compare), and eligibility evidence. The concierge has no search
  tool, so delegation is required and shows in the runtime's "agents" panel.
- Website actions use the official `registerActions(actions)` pattern, with effects
  `read`/`write`/`irreversible`. Only `clear_saved_list` is irreversible.
- Known gap, disclosed: the patched runtime runs `write` actions without a dialog
  (`runtime/README.md`). Spec §3.1 asks for writes to be shown. Our writes only change the
  visitor's saved list, and they can be undone.

## 4. Interoperability (_planned_: T11–T12)

- A bridge shares the public read actions with `callerOrigins: "*"`. Writes are never shared.
- The concierge calls one second-origin partner network: Opportunity Compass if
  `check_partner.mjs` passes, otherwise a separately deployed site of our own. The consent card,
  `peer_policy: closed` and `allowed_peers` are used.

## 5. Security baseline (T1)

- There are no secrets in the project. The visitor's LLM key is held by the runtime in the
  visitor's browser. `.env*` is git-ignored. `.env.example` documents that `VITE_*` values
  are public.
- `public/runtime/` is byte-identical to upstream. `npm run verify:runtime` checks it against
  `runtime.lock.json`. `.gitattributes` marks it `-text`, so git never rewrites its line endings.
- `vercel.json` (draft, verified on deploy in T14) adds `Access-Control-Allow-Origin: *` to the
  public agent files. It also adds the official CSP for `runtime/sandbox-worker.js`.

## 6. Decisions log

| #   | Decision                                                                                                                                                                                               | Reason                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Implement spec Profile 0.2 (= 0.3 normatively)                                                                                                                                                         | `docs/SPECIFICATION_VERSION.md`                                                                                                                           |
| D2  | Runtime pinned at reference commit `c664b0f`, exported from git blobs                                                                                                                                  | The reference clone uses `core.autocrlf=true`, so its checkout has CRLF line endings. Git blobs are the true upstream bytes                               |
| D3  | Runtime, store and agent files in `public/`; React in `src/`                                                                                                                                           | §2                                                                                                                                                        |
| D4  | `importPublicModule()` helper for public modules                                                                                                                                                       | Vite 8 bundling behaviour, §2.3                                                                                                                           |
| D5  | ESLint (flat config) + Prettier; both ignore `public/runtime/`                                                                                                                                         | Catch hook/JS mistakes. The runtime must never be reformatted                                                                                             |
| D6  | No backend, no database                                                                                                                                                                                | Curated static data. Keys stay in the browser. Partners run in the browser                                                                                |
| D7  | Two agents, education-only MVP                                                                                                                                                                         | Spec §6 needs two agents. `network_design.md` warns against extra agents                                                                                  |
| D8  | Tailwind v4 `@theme static` tokens with the default palette, radii, shadows and breakpoints reset                                                                                                      | Only brand tokens exist; a stray default class produces nothing and `check:tokens` reports it; semantic layer ready for dark mode (docs/DESIGN_SYSTEM.md) |
| D9  | Fonts self-hosted through Fontsource (OFL)                                                                                                                                                             | No third-party requests (privacy, CSP `font-src 'self'`)                                                                                                  |
| D10 | Own primitives on native elements (`<dialog>`, `<select>`), no UI library                                                                                                                              | Fewer dependencies; native focus management and semantics                                                                                                 |
| D11 | React Router 8 (already installed) in data mode: `createBrowserRouter` + lazy routes + `ErrorBoundary` + `HydrateFallback`                                                                             | One route table; per-page code splitting; route-level loading and error UI without extra libraries                                                        |
| D12 | Enforced layers in `src/` (`check:imports`)                                                                                                                                                            | Clear component/service boundaries, no circular imports                                                                                                   |
| D13 | `/about` kept separate from `/how-it-works`; `/design-system` added (internal, `noindex`)                                                                                                              | Follows the T3 brief; keeps the T2 reference sheet reachable for visual and accessibility checks                                                          |
| D14 | One shared store (`public/core/opportunity-store.js`) in the official page-object shape, plus `subscribe`/`getSnapshot` for React; data in `public/data/opportunities.json`                            | The runtime's actions and React must share one instance (T5, `STATE_MANAGEMENT.md`)                                                                       |
| D15 | Five `local-only` website actions in `public/site-actions.js` (4 `read`, `save_opportunity` `write`), registered by `agent-manifest.json`; writes need the visitor's approval in the page's own dialog | Real capabilities for agents with the official mechanism; closes the runtime's write-confirmation gap without patching it (T7, `WEBSITE_ACTIONS.md`)      |
