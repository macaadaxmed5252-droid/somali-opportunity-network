# File structure

How the project is organised, what each important file does, and how the files relate.
`npm run check:imports` enforces the layer rules below.

## 1. Top level

```
somali-opportunity-network/
├─ index.html              Vite entry HTML (loads src/main.jsx and the T1 spike script)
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

**Service boundary.** UI code never reads data directly. Pages call `src/services/opportunityService.js` (records) and use `hooks/useSaved.js` (saved list over `services/savedService.js`). Today the service serves the labelled demonstration records; when verified data arrives it will wrap the shared store in `public/core/` (loaded with `importPublicModule()`), which the agent actions also use, and the pages will not change. Opportunity components reach saved state only through hooks.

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
| `/design-system`     | `DesignSystemPage`      | Internal reference sheet + T1 integration check. Not in navigation, `noindex`          |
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

| File                                      | Responsibility                                                                                                           | Imported by                                      | Imports                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | ---------------------------------------------------------------- |
| `src/main.jsx`                            | Mounts React with the router                                                                                             | `index.html`                                     | `app/router.jsx`, `index.css`                                    |
| `src/app/router.jsx`                      | Route table, lazy pages, error boundary, fallbacks                                                                       | `main.jsx`                                       | `layouts/RootLayout`, `pages/*`, `components/layout/PageLoading` |
| `src/layouts/RootLayout.jsx`              | Shell: header, progress, `<main id="main">`, footer, scroll restoration, route focus. The assistant dock will mount here | router                                           | `components/layout/*`, `hooks/useRouteFocus`                     |
| `src/components/layout/SiteHeader.jsx`    | Connects `NavBar` to `NavLink`. Clears "current" on 404                                                                  | RootLayout                                       | `ui/NavBar`, `config/site`                                       |
| `src/components/layout/SiteFooter.jsx`    | Footer nav, source-verification note, licence link                                                                       | RootLayout                                       | `brand/Logo`, `config/site`                                      |
| `src/components/layout/RouteProgress.jsx` | Navigation loading indicator + status text                                                                               | RootLayout                                       | `react-router`                                                   |
| `src/components/layout/PageHeader.jsx`    | Page `<h1>`, lead, tab title; `PageBody` content wrapper                                                                 | pages                                            | `hooks/useDocumentTitle`, `lib/cx`                               |
| `src/components/layout/PageLoading.jsx`   | First-load fallback                                                                                                      | router                                           | `ui/Spinner`                                                     |
| `src/config/site.js`                      | Site name, tagline, source URL, main navigation                                                                          | header, footer, pages                            | none                                                             |
| `src/hooks/useDocumentTitle.js`           | Sets `document.title`                                                                                                    | PageHeader, pages                                | `config/site`                                                    |
| `src/hooks/useRouteFocus.js`              | Focus to `<h1>` after navigation                                                                                         | RootLayout                                       | `react-router`                                                   |
| `src/hooks/useNoIndex.js`                 | Adds a robots `noindex` meta while mounted                                                                               | NotFound, DesignSystem pages                     | none                                                             |
| `src/hooks/useSpikeStore.js`              | T1 spike store hook (removed in T5)                                                                                      | design-system/IntegrationCheck                   | `lib/publicModule`                                               |
| `src/lib/publicModule.js`                 | Native `import()` of `public/` modules (one shared instance)                                                             | hooks, design-system                             | none                                                             |
| `src/components/ui/*`                     | Design-system primitives (`docs/DESIGN_SYSTEM.md`)                                                                       | everywhere in UI                                 | `lib/cx`, `brand/Logo`                                           |
| `src/styles/tokens.css`, `base.css`       | Design tokens and global element styles                                                                                  | `index.css`                                      | none                                                             |
| `src/config/opportunities.js`             | Categories, eligibility grades, cost types, sort and filter options                                                      | services, components, pages                      | none                                                             |
| `src/services/opportunityService.js`      | The UI's only access to records (list, get, by ids, featured)                                                            | pages                                            | `opportunityQuery`, `lib/dates`, demo records (lazy)             |
| `src/services/opportunityQuery.js`        | Pure search / filter / sort / URL-parameter sanitising (unit-tested)                                                     | service, pages                                   | `lib/dates`                                                      |
| `src/services/demoOpportunities.js`       | Six fictional, labelled demonstration records                                                                            | service (separate chunk), tests                  | none                                                             |
| `src/services/savedService.js`            | Saved ids in localStorage, validated, cross-tab                                                                          | `hooks/useSaved`                                 | none                                                             |
| `src/hooks/useAsync.js`                   | Loading / success / error + retry for service calls                                                                      | pages                                            | react                                                            |
| `src/hooks/useSaved.js`                   | React binding for the saved list                                                                                         | SaveButton, SavedPage                            | `services/savedService`                                          |
| `src/components/opportunity/*`            | Card, badges, deadline text, save button, search form, demo notice                                                       | pages                                            | `ui`, `hooks/useSaved`, `config/opportunities`, `lib/dates`      |
| `src/lib/dates.js`                        | UTC calendar-day helpers and date formatting                                                                             | services, components                             | none                                                             |
| `public/runtime/`                         | Official browser runtime, unchanged                                                                                      | (later) `site.js`                                | itself                                                           |
| `public/core/spike-store.js`              | T1 spike shared store (replaced in T5)                                                                                   | React hook, `spike-check.js`, `spike-actions.js` | none                                                             |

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
| `scripts/lib/cdp.mjs`        | Shared headless-Chrome driver for the browser scripts                                                     |
| `tests/*.test.mjs`           | Node unit tests (`npm test`)                                                                              |
