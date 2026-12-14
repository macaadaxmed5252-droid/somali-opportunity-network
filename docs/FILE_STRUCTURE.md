# File structure

How the project is organised, what each important file does, and how the files relate.
`npm run check:imports` enforces the layer rules below.

## 1. Top level

```
somali-opportunity-network/
├─ index.html              Vite entry HTML (loads src/main.jsx)
├─ vite.config.js          React + Tailwind plugins; public/ is served as-is, never bundled
├─ vercel.json             Hosting headers (CORS for agent files, sandbox CSP) + SPA rewrite
├─ package.json            Scripts and dependencies (Node ≥ 22.22: React Router 8 requires it)
├─ runtime.lock.json       SHA-256 of every official runtime file (see verify:runtime)
├─ eslint.config.js        Lint rules; ignores public/runtime
├─ .env.example            Documents that the app needs no secrets
├─ LICENSE, NOTICE         Apache-2.0; third-party notice for the runtime
├─ docs/                   Project documentation and screenshots
├─ scripts/                Verification scripts (Node, no dependencies except axe-core)
├─ public/                 Served unchanged: runtime, shared store, brand assets
└─ src/                    React application (bundled by Vite)
```

## 2. `src/` layers

A file may import from its own layer and from the layers listed to its right. A layer never
imports from a layer above it, so there are no cycles across layers.

| Layer                  | Folder                    | May import                                              |
| ---------------------- | ------------------------- | ------------------------------------------------------- |
| Entry                  | `main.jsx`, `index.css`   | app, styles                                             |
| App                    | `app/`                    | layouts, pages, components, config, lib                 |
| Layouts                | `layouts/`                | components, hooks, config, lib                          |
| Pages                  | `pages/`                  | components, design-system, hooks, services, config, lib |
| Design-system sheet    | `design-system/`          | components, hooks, config, lib                          |
| Layout components      | `components/layout/`      | ui, brand, hooks, config, lib                           |
| Opportunity components | `components/opportunity/` | ui, brand, hooks, config, lib                           |
| UI primitives          | `components/ui/`          | brand, lib                                              |
| Brand                  | `components/brand/`       | lib                                                     |
| Hooks                  | `hooks/`                  | services, config, lib                                   |
| Services               | `services/`               | config, lib                                             |
| Config                 | `config/`                 | nothing                                                 |
| Lib                    | `lib/`                    | nothing                                                 |
| Styles                 | `styles/`                 | nothing                                                 |

Pages do not import each other. The only exception is `RouteErrorPage`, which renders
`NotFoundPage` for 404 responses.

**State boundary.** UI code never reads data directly. All shared state (records, saved list, loading status) lives in ONE store, `public/core/opportunity-store.js`, which React and the official runtime's website actions both import by the same URL. React reaches it only through `hooks/useOpportunityStore.js` (over `services/storeClient.js`). See `docs/STATE_MANAGEMENT.md`.

## 3. Routing

`src/app/router.jsx` defines every route in one place. It uses `createBrowserRouter` (React
Router 8, data mode) and `RouterProvider` from `react-router/dom`.

| Path                 | Page                    | Notes                                                                                  |
| -------------------- | ----------------------- | -------------------------------------------------------------------------------------- |
| `/`                  | `HomePage`              | Landing: value proposition, search, categories, featured (demo), agentic system, trust |
| `/opportunities`     | `OpportunitiesPage`     | Discovery: search, category / eligibility / cost filters, sort; state in the URL       |
| `/opportunities/:id` | `OpportunityDetailPage` | Record detail. Validates the id format; unknown ids show "not found"                   |
| `/assistant`         | `AssistantPage`         | Assistant workspace; placeholders labelled (agents arrive in a later task)             |
| `/saved`             | `SavedPage`             | Saved list (this browser only)                                                         |
| `/how-it-works`      | `HowItWorksPage`        | What works today, the four parts, checks, eligibility labels                           |
| `/about`             | `AboutPage`             | Purpose, challenge, licence                                                            |
| `/design-system`     | `DesignSystemPage`      | Internal reference sheet + live store / runtime check. Not in navigation, `noindex`    |
| `*`                  | `NotFoundPage`          | Inside the layout. `noindex`. No nav item marked current                               |

Behaviour:

- **Code splitting:** each page is a lazy route (`lazy: () => import(...)`). `NotFoundPage` is
  loaded eagerly, because the error page uses it and it must work even when chunks fail.
- **Loading:** `HydrateFallback` (`PageLoading`) shows on first load. `RouteProgress` shows a bar
  and a screen-reader status while a page chunk loads.
- **Errors:** a pathless route with `ErrorBoundary: RouteErrorPage` wraps all pages, so errors
  show inside the layout and the header stays usable. A chunk that fails to download gets a
  "could not load / reload" message.
- **Focus:** after in-app navigation, `useRouteFocus` moves focus to the new `<h1>`.
- **Titles:** `PageHeader` (or `useDocumentTitle`) sets "Page · Somali Opportunity Network".
- **Scroll:** `<ScrollRestoration />` in the layout.
- **Refresh and direct links:** the host must answer unknown paths with `index.html`.
  `vercel.json` rewrites, and `vite dev` / `vite preview` do the same. The official
  `serve_site.mjs` has no fallback, so it only serves `/` directly.

## 4. Important files

| File                                                                                          | Responsibility                                                                                                                                                                                | Imported by                                               | Imports                                                          |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------- |
| `src/main.jsx`                                                                                | Mounts React with the router                                                                                                                                                                  | `index.html`                                              | `app/router.jsx`, `index.css`                                    |
| `src/app/router.jsx`                                                                          | Route table, lazy pages, error boundary, fallbacks                                                                                                                                            | `main.jsx`                                                | `layouts/RootLayout`, `pages/*`, `components/layout/PageLoading` |
| `src/layouts/RootLayout.jsx`                                                                  | Shell: header, progress, `<main id="main">`, footer, scroll restoration, route focus. The assistant dock will mount here                                                                      | router                                                    | `components/layout/*`, `hooks/useRouteFocus`                     |
| `src/components/layout/SiteHeader.jsx`                                                        | Connects `NavBar` to `NavLink`. Clears "current" on 404                                                                                                                                       | RootLayout                                                | `ui/NavBar`, `config/site`                                       |
| `src/components/layout/SiteFooter.jsx`                                                        | Footer nav, source-verification note, licence link                                                                                                                                            | RootLayout                                                | `brand/Logo`, `config/site`                                      |
| `src/components/layout/RouteProgress.jsx`                                                     | Navigation loading indicator + status text                                                                                                                                                    | RootLayout                                                | `react-router`                                                   |
| `src/components/layout/PageHeader.jsx`                                                        | Page `<h1>`, lead, tab title; `PageBody` content wrapper                                                                                                                                      | pages                                                     | `hooks/useDocumentTitle`, `lib/cx`                               |
| `src/components/layout/PageLoading.jsx`                                                       | First-load fallback                                                                                                                                                                           | router                                                    | `ui/Spinner`                                                     |
| `src/config/site.js`                                                                          | Site name, tagline, source URL, main navigation                                                                                                                                               | header, footer, pages                                     | none                                                             |
| `src/hooks/useDocumentTitle.js`                                                               | Sets `document.title`                                                                                                                                                                         | PageHeader, pages                                         | `config/site`                                                    |
| `src/hooks/useRouteFocus.js`                                                                  | Focus to `<h1>` after navigation                                                                                                                                                              | RootLayout                                                | `react-router`                                                   |
| `src/hooks/useNoIndex.js`                                                                     | Adds a robots `noindex` meta while mounted                                                                                                                                                    | NotFound, DesignSystem pages                              | none                                                             |
| `src/lib/publicModule.js`                                                                     | Native `import()` of `public/` modules (one shared instance)                                                                                                                                  | hooks, design-system                                      | none                                                             |
| `src/components/ui/*`                                                                         | Design-system primitives (`docs/DESIGN_SYSTEM.md`)                                                                                                                                            | everywhere in UI                                          | `lib/cx`, `brand/Logo`                                           |
| `src/styles/tokens.css`, `base.css`                                                           | Design tokens and global element styles                                                                                                                                                       | `index.css`                                               | none                                                             |
| `src/config/opportunities.js`                                                                 | Categories, eligibility grades, cost types, sort and filter options                                                                                                                           | services, components, pages                               | none                                                             |
| `public/core/opportunity-store.js`                                                            | THE shared store: state, operations, subscriptions, persistence                                                                                                                               | React (via `storeClient`), website actions (later), tests | `opportunity-query.js`                                           |
| `public/core/opportunity-query.js`                                                            | Vocabulary, search / filter / sort (pure)                                                                                                                                                     | store, tests                                              | `opportunity-schema.js`                                          |
| `public/core/opportunity-schema.js`                                                           | Data schema v2: `validateRecord`, `validateDataset`, `toRecord` (T6)                                                                                                                          | store, `validate-data`, tests                             | none                                                             |
| `public/core/action-approval.js`                                                              | The visitor's approval for website writes; fails closed (T7)                                                                                                                                  | `site-actions.js`, `services/approvalClient`              | none                                                             |
| `public/site-actions.js`                                                                      | The six website actions (five from T7, `get_partner_sites` from T12), registered through `agent-manifest.json` (T7)                                                                           | official runtime                                          | store, approval                                                  |
| `public/agent-manifest.json`                                                                  | Network list, router, peers, linking and `actions` registration (T7–T8)                                                                                                                       | official runtime                                          | n/a                                                              |
| `public/somali_opportunity_network.hocon`                                                     | The two-agent network source (T8, `docs/AGENT_NETWORK.md`)                                                                                                                                    | `build_network.mjs`                                       | n/a                                                              |
| `public/somali_opportunity_network.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/` | Generated by `npm run build:network`; never edited                                                                                                                                            | official runtime, other agent sites                       | n/a                                                              |
| `public/site.js`                                                                              | Boots the official runtime for the assistant page; states, Stop, provider display (T9)                                                                                                        | `services/assistantClient`                                | runtime                                                          |
| `src/services/assistantClient.js`, `src/hooks/useAssistant.js`                                | Load `site.js` once; attach the assistant and follow its state                                                                                                                                | `pages/AssistantPage`                                     | `lib/publicModule`                                               |
| `src/styles/assistant.css`                                                                    | The runtime's `--ns-*` variables and overrides, from the site's tokens                                                                                                                        | `index.css`                                               | tokens                                                           |
| `public/links.json`                                                                           | Publisher-owned peer-link map; this network binds no peers (T10)                                                                                                                              | official runtime, partner sites                           | n/a                                                              |
| `scripts/check-public-files.mjs`                                                              | Fetches every public agent file and checks status, type, CORS, schema, cross-references, `vercel.json` and content (T10)                                                                      | `npm run check:public`                                    | runtime kernel                                                   |
| `scripts/run-official-tests.mjs`                                                              | Runs the reference repo's runtime and linking tests on this site's `public/runtime`, in a temp mirror (T11)                                                                                   | `npm run test:official`                                   | reference repo (read only)                                       |
| `scripts/check-partner-live.mjs`                                                              | This site calls the real Opportunity Compass network on its origin: consent, local run, bridge read, router and key isolation, limit, decline, policy error; `--live` adds a real model (T12) | `npm run check:partner`                                   | cdp, reference repo (read only), internet                        |
| `public/core/partner-sites.js`                                                                | The partner list: for the page panel and the `get_partner_sites` read (T12)                                                                                                                   | page, `site-actions.js`                                   | —                                                                |
| `src/hooks/usePartnerSites.js`, `src/services/partnerSitesClient.js`                          | Load the partner list for the Assistant page (T12)                                                                                                                                            | `AssistantPage.jsx`                                       | `publicModule.js`                                                |
| `docs/PEER_INTEROPERABILITY.md`                                                               | The T12 peer workflow and evidence                                                                                                                                                            | —                                                         | —                                                                |
| `scripts/check-peer-interop.mjs`                                                              | A second origin loads this network: official caller fixture, build, server and scripted router (T11)                                                                                          | `npm run check:peer`                                      | cdp, reference repo (read only)                                  |
| `docs/COMPLIANCE_AUDIT.md`                                                                    | The T11 compliance audit                                                                                                                                                                      | —                                                         | —                                                                |
| `scripts/check-assistant.mjs`, `scripts/lib/mock-router.mjs`                                  | Browser tests of the assistant; a local fault-injection router                                                                                                                                | `npm run check:assistant`                                 | cdp                                                              |
| `scripts/live-network.mjs`                                                                    | Runs the network against a real model with `LLM_API_KEY` (never stored)                                                                                                                       | owner                                                     | runtime, site actions                                            |
| `tests/agentNetwork.test.mjs`, `tests/support/scripted_model.mjs`                             | Network tests with the official `runAgent` and the template's `ScriptedModel`                                                                                                                 | `npm test`                                                | runtime, site actions                                            |
| `src/services/approvalClient.js`                                                              | Imports the approval module once by its one URL                                                                                                                                               | `hooks/useActionApproval`                                 | `lib/publicModule`                                               |
| `src/hooks/useActionApproval.js`                                                              | Installs the page as approver; pending request + answer                                                                                                                                       | `ActionApprovalDialog`                                    | `services/approvalClient`                                        |
| `src/components/layout/ActionApprovalDialog.jsx`                                              | The approval dialog, mounted in `RootLayout`                                                                                                                                                  | `layouts/RootLayout`                                      | `ui`, hooks                                                      |
| `public/data/opportunities.json`                                                              | The verified dataset (12 records, `docs/DATA_SOURCES.md`)                                                                                                                                     | store (fetch)                                             | n/a                                                              |
| `tests/fixtures/demo-opportunities.json`                                                      | Fictional records the browser and store tests use instead of the live data                                                                                                                    | tests, `check-pages`, `check-state`                       | n/a                                                              |
| `src/services/storeClient.js`                                                                 | Imports the store module once by its one URL                                                                                                                                                  | `hooks/useOpportunityStore`                               | `lib/publicModule`                                               |
| `src/services/opportunityFilters.js`                                                          | Discovery filters ↔ URL parameters                                                                                                                                                            | discovery page                                            | `config/opportunities`                                           |
| `src/hooks/useOpportunityStore.js`                                                            | `useSyncExternalStore` binding: `{store, snapshot, status, error, retry}`                                                                                                                     | pages, `SaveButton`, design-system                        | `services/storeClient`                                           |
| `src/components/opportunity/*`                                                                | Card, badges, deadline text, save button, search form, demo notice                                                                                                                            | pages                                                     | `ui`, `hooks/useSaved`, `config/opportunities`, `lib/dates`      |
| `src/lib/dates.js`                                                                            | UTC calendar-day helpers and date formatting                                                                                                                                                  | services, components                                      | none                                                             |
| `public/runtime/`                                                                             | Official browser runtime, unchanged                                                                                                                                                           | (later) `site.js`                                         | itself                                                           |

## 5. Scripts

| Script                       | Purpose                                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------------------------- |
| `scripts/verify-runtime.mjs` | Runtime copy is byte-identical to the pinned upstream                                                     |
| `scripts/check-contrast.mjs` | WCAG contrast of every token pair                                                                         |
| `scripts/check-tokens.mjs`   | UI uses design tokens only                                                                                |
| `scripts/check-imports.mjs`  | Layer rules and circular imports                                                                          |
| `scripts/check-routes.mjs`   | Every route by direct load, 404s, in-app navigation, history, reload, mobile menu, chunk failure, console |
| `scripts/check-a11y.mjs`     | axe-core + keyboard + fonts + external requests for one URL                                               |
| `scripts/check-pages.mjs`    | Page-level UI behaviour on every page (T4)                                                                |
| `scripts/check-state.mjs`    | Shared state through React and the official runtime's loader (T5)                                         |
| `scripts/validate-data.mjs`  | Release check of the dataset; `--online` requests every URL (T6)                                          |
| `scripts/check-actions.mjs`  | Website actions through the runtime's manifest loader, tool table and dispatcher (T7)                     |
| `scripts/lib/cdp.mjs`        | Shared headless-Chrome driver for the browser scripts                                                     |
| `tests/*.test.mjs`           | Node unit tests (`npm test`)                                                                              |
