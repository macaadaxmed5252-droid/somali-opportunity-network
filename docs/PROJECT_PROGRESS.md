# Project progress

Statuses: Not tested · Passed · Failed · Blocked. A row is Passed only with evidence.

## Task log

| Task | Name                                                | Status   | Date       |
| ---- | --------------------------------------------------- | -------- | ---------- |
| T1   | Project foundation and official runtime integration | Complete | 2026-12-13 |
| T2   | Brand identity and design system                    | Complete | 2026-12-13 |
| T3   | Application architecture and routing                | Complete | 2026-12-13 |
| T4   | Complete responsive frontend                        | Complete | 2026-12-13 |
| T5   | Shared application state and data flow              | Complete | 2026-12-13 |
| T6   | Verified education opportunity dataset              | Complete | 2026-12-13 |
| T7   | Real website actions and capability registration    | Complete | 2026-12-13 |
| T8   | Neuro SAN two-agent network                         | Complete | 2026-12-13 |
| T9   | LLM and official browser runtime integration        | Complete | 2026-12-14 |
| T10  | Public Open Agentic Web artifacts                   | Complete | 2026-12-14 |
| T11  | Open Agentic Web compliance audit                   | Complete | 2026-12-14 |
| T12  | Real second-origin agent network interoperability   | Complete | 2026-12-14 |
| T13  | Application security and privacy review             | Complete | 2026-12-14 |
| T14  | End-to-end quality assurance and regression testing | Complete | 2026-12-14 |
| T15  | Secure production deployment                        | Complete | 2026-12-15 |
| UI   | Visual redesign: depth, 3D and motion (before T16)  | Complete | 2026-12-15 |
| T16  | Stage 1 conformance gate and runtime 0.2.3          | Complete | 2026-12-19 |
| T17  | Data schema v3: requirements, documents, 16 records | Complete | 2026-12-19 |
| T18  | "Ma u qalantaa?" readiness profile                  | Complete | 2026-12-19 |
| T19  | Application planner and calendar reminders          | Complete | 2026-12-23 |
| T20  | Somali and English interface                        | Complete | 2026-12-23 |
| R1   | Final review fixes before submission                | Complete | 2026-12-29 |

## T1 evidence

Environment: Node v25.2.1 (the skill requires 22+), npm 11.6.2, git 2.51.2, Windows 11. Vite 8.4.2.

| Requirement                          | Test                                                                                                                         | Result                                                                                                                                                 | Evidence                                                                        | Status                       |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ---------------------------- |
| Dependencies install                 | `npm install`                                                                                                                | 0 vulnerabilities                                                                                                                                      | `npm audit`: "found 0 vulnerabilities"                                          | Passed                       |
| Production build                     | `npm run build`                                                                                                              | 0 errors, 0 warnings                                                                                                                                   | 18 modules, `dist/assets/index-*.js` 221 kB                                     | Passed                       |
| Lint / format                        | `npm run lint`, `npm run format:check`                                                                                       | clean                                                                                                                                                  | exit 0                                                                          | Passed                       |
| Runtime unchanged                    | `npm run verify:runtime`                                                                                                     | 39/39 files identical to upstream git blobs at `c664b0f`                                                                                               | tree SHA-256 `fa5eb70e60145d3f8a26dc4f89fb00a72f608b49b5dcbea1c5c6325c538b3752` | Passed                       |
| Integrity check catches tampering    | Append one line to `public/runtime/README.md`                                                                                | exit 1, "hash differs … README.md"; restored → exit 0                                                                                                  | console output                                                                  | Passed                       |
| Runtime copied into `dist` unchanged | hash `dist/runtime` against the lock                                                                                         | 39 identical, 0 different                                                                                                                              | console output                                                                  | Passed                       |
| Dev server serves public modules     | `vite` + curl                                                                                                                | `/`, `/core/spike-store.js`, `/runtime/index.js`, `/spike-actions.js` → 200 `text/javascript`                                                          | curl                                                                            | Passed                       |
| Runtime loads in the browser (dev)   | headless Chrome (CDP)                                                                                                        | `import("/runtime/index.js")` → exports `ActionRegistry, AgentNetwork, ChatMessageType, Engine, TraceBus, boot, mountApp, parseHocon, validateNetwork` | CDP report, 0 console errors                                                    | Passed                       |
| One store instance (dev)             | React id = page-script id = id returned by an action run through the runtime's `loadActionModule` + `ActionRegistry.execute` | `qjpqlo7u` ×3. Counter 0→1 (page script), 1→2 (runtime action, receipt `succeeded`), and React re-rendered both times                                  | CDP report                                                                      | Passed                       |
| Same checks on production build      | `serve_site.mjs dist --port 8090` + CDP                                                                                      | ids `hof6vz68` ×3, runtime loaded, 0 problems                                                                                                          | CDP report                                                                      | Passed                       |
| `sandbox-worker.js` CSP (local)      | `curl -I` via `serve_site.mjs`                                                                                               | `default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'`                                                                          | curl                                                                            | Passed                       |
| Vercel headers                       | deploy + curl                                                                                                                | —                                                                                                                                                      | —                                                                               | Not tested (deployment task) |
| Secrets                              | scan of tracked files + `.gitignore` check                                                                                   | no secrets. `.env*` ignored, only `.env.example` tracked                                                                                               | see T1 report                                                                   | Passed                       |

## T2 evidence

| Requirement                                     | Test                                           | Result                                                                                                                            | Evidence                                                             | Status           |
| ----------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------- |
| Lint                                            | `npm run lint`                                 | clean                                                                                                                             | exit 0                                                               | Passed           |
| Build                                           | `npm run build`                                | 0 errors, 0 warnings                                                                                                              | Vite output                                                          | Passed           |
| Contrast (WCAG AA)                              | `npm run check:contrast`                       | 42/42 pairs pass                                                                                                                  | console output                                                       | Passed           |
| Tokens only, no default palette                 | `npm run check:tokens`                         | 52 colour tokens; no raw colours in `src/`; built CSS has no oklch/default palette. Probe file with 7 violations → all 7 reported | console output                                                       | Passed           |
| axe-core (WCAG 2.0/2.1/2.2 A+AA, best practice) | `npm run check:a11y -- http://127.0.0.1:8090/` | 0 violations at desktop, dialog open, mobile, mobile menu open                                                                    | console output                                                       | Passed           |
| Keyboard focus visible                          | same (Tab through 24 stops)                    | every stop has a ≥2 px outline                                                                                                    | console output                                                       | Passed           |
| Dialog focus                                    | same                                           | opens with focus on heading; Escape closes; focus returns to trigger                                                              | console output                                                       | Passed           |
| Responsive                                      | same at 390 px                                 | no horizontal overflow; menu opens (aria-expanded=true, 5 links)                                                                  | `docs/screenshots/t2-design-system-mobile.png`, `t2-mobile-menu.png` | Passed           |
| Self-hosted fonts, no third-party requests      | same                                           | 3 families loaded; external requests: none                                                                                        | console output                                                       | Passed           |
| Logo and favicon                                | visual review at 16/32/64/128 px               | legible on light and dark                                                                                                         | `docs/screenshots/t2-logo-sheet.png`                                 | Passed           |
| Runtime still unchanged                         | `npm run verify:runtime`                       | 39/39 identical                                                                                                                   | console output                                                       | Passed           |
| Screen-reader pass                              | NVDA / VoiceOver                               | —                                                                                                                                 | —                                                                    | Not tested (T13) |

## T3 evidence

Routes tested: `/`, `/opportunities`, `/opportunities/:id`, `/assistant`, `/saved`, `/how-it-works`, `/about`, `/design-system`, and unknown paths.

| Requirement                           | Test                                                                   | Result                                                                                                                                    | Evidence                                    | Status                       |
| ------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------- |
| Lint / format                         | `npm run lint`, `format:check`                                         | clean                                                                                                                                     | exit 0                                      | Passed                       |
| Production build                      | `npm run build`                                                        | 0 errors, 0 warnings; one chunk per page                                                                                                  | Vite output                                 | Passed                       |
| Layer boundaries, no circular imports | `npm run check:imports`                                                | 42 files, layer rules respected, no cycles; probe files with a layer violation, a sibling-page import and a 2-file cycle → all 3 reported | console output                              | Passed                       |
| All routes by direct URL (= refresh)  | `npm run check:routes -- http://localhost:4173` (vite preview of dist) | HTTP 200, correct `<h1>`, tab title, active nav, one `<h1>` per page                                                                      | console output                              | Passed                       |
| Unknown routes                        | same: `/does-not-exist`, `/opportunities/a/b`                          | not-found page inside layout, no nav item current, `noindex`                                                                              | console output                              | Passed                       |
| In-app navigation                     | same: click each header link + logo                                    | no full reload, URL and `<h1>` change, focus moves to `<h1>`                                                                              | console output                              | Passed                       |
| History and reload                    | same                                                                   | back, forward, reload on a deep route                                                                                                     | console output                              | Passed                       |
| Mobile menu                           | same at 390 px                                                         | opens, navigates, closes                                                                                                                  | console output                              | Passed                       |
| Route-level error handling            | same, page chunk blocked                                               | "This page could not load" + reload, header still usable                                                                                  | console output                              | Passed                       |
| Console errors                        | same                                                                   | none (errors, warnings, failed requests)                                                                                                  | console output                              | Passed                       |
| Same route suite on dev server        | `check:routes -- http://localhost:5173`                                | 22/22                                                                                                                                     | console output                              | Passed                       |
| Accessibility on every route          | `check:a11y` × 9 URLs                                                  | 0 axe violations (desktop, mobile, mobile menu; dialog on design-system), visible focus, no overflow, no external requests                | console output; `docs/screenshots/t3-*.png` | Passed                       |
| Vercel rewrite for deep links         | deploy + curl                                                          | —                                                                                                                                         | —                                           | Not tested (deployment task) |

## T4 evidence

Pages: landing, discovery, detail, assistant workspace, saved, how it works, about. Details in `docs/USER_INTERFACE.md`.

| Requirement                                                                                                                           | Test                                                | Result                                                          | Status |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------- | ------ |
| Lint / format                                                                                                                         | `npm run lint`, `format:check`                      | clean                                                           | Passed |
| Production build                                                                                                                      | `npm run build`                                     | 0 errors, 0 warnings; records in their own chunk                | Passed |
| Query logic + demo-record rules                                                                                                       | `npm test`                                          | 8/8                                                             | Passed |
| Layer boundaries                                                                                                                      | `check:imports`                                     | new `components/opportunity` layer; no violations or cycles     | Passed |
| Page behaviour (forms, filters, sorting, keyboard, empty / loading / error + retry, saved list, assistant input, honest placeholders) | `check:pages` on vite preview and on the dev server | 67/67, repeated runs                                            | Passed |
| Desktop / tablet / mobile: heading order, no horizontal overflow                                                                      | `check:pages` at 1280, 768, 390 px                  | all 7 pages pass                                                | Passed |
| Accessibility                                                                                                                         | `check:a11y` × 11 URLs                              | 0 axe violations (desktop, mobile, menu, dialog), visible focus | Passed |
| WCAG contrast review                                                                                                                  | `check:contrast`                                    | 49/49 pairs, including the new T4 pairs                         | Passed |
| Tokens only / brand palette                                                                                                           | `check:tokens`                                      | pass                                                            | Passed |
| Routing still intact                                                                                                                  | `check:routes`                                      | 22/22                                                           | Passed |
| Console errors / other-origin requests                                                                                                | `check:pages`, `check:a11y`                         | none                                                            | Passed |

## T5 evidence

Details in `docs/STATE_MANAGEMENT.md`.

| Requirement                                           | Test                                                                                                | Result                                                                            | Status |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------ |
| Official store mechanism inspected                    | `site_actions.md`, `templates/site-actions.js`, `runtime/action-transport.js`, `runtime/actions.js` | page-object shape, refusals by return, one URL without `?v=`                      | Passed |
| Unit tests                                            | `npm test`                                                                                          | 28/28 (20 store, 8 query)                                                         | Passed |
| Tests catch real bugs                                 | 3 deliberate store bugs                                                                             | each one failed the suite; file restored                                          | Passed |
| React ↔ official runtime, one instance                | `check:state` (runtime's own `loadActionModule` + `ActionRegistry.execute`)                         | 23/23 on vite preview and dev; `?v=` control is a separate instance               | Passed |
| Add / remove / update / duplicate / missing / invalid | `npm test`, `check:state`                                                                           | all covered                                                                       | Passed |
| Subscribe / unsubscribe, no leaks                     | `npm test`, `check:state`                                                                           | 7 → 0 subscribers on leaving, stable after 5 round trips; window listener removed | Passed |
| Refresh persistence                                   | `npm test`, `check:state`, `check:pages`                                                            | saved list persists (React and runtime); records and filters are not stored       | Passed |
| T4 pages unchanged in behaviour                       | `check:pages`, `check:routes`, `check:a11y`                                                         | 67/67, 22/22, 0 violations                                                        | Passed |
| Lint / build                                          | `npm run lint`, `npm run build`                                                                     | clean, 0 warnings                                                                 | Passed |

## T6 evidence

Details in `docs/DATA_SOURCES.md`.

| Requirement                                                                                          | Test                                                                                | Result                                         | Status |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------- | ------ |
| Official sources, verified URLs                                                                      | research on official pages; `validate:data -- --online`                             | 12 records; 40/40 URLs HTTP 200 on 2026-12-13  | Passed |
| Schema + automated validation                                                                        | `npm run validate:data`                                                             | 12 records, 0 problems                         | Passed |
| Invalid URLs, missing fields, duplicate ids, wrong categories, expired deadlines, unverified records | `npm test` (`opportunitySchema.test.mjs`, 15 tests)                                 | all rejected                                   | Passed |
| Tests catch real bugs                                                                                | 6 deliberate validator bugs                                                         | each failed the suite; file restored           | Passed |
| Somalia not over-claimed                                                                             | schema rule + test                                                                  | 4 records with quoted evidence, 8 "not stated" | Passed |
| Free audit ≠ free certificate                                                                        | schema rule + test                                                                  | separate `cost.certificate` field              | Passed |
| Site works on the real data                                                                          | `check:pages` (fixture + live section), `check:state`, `check:routes`, `check:a11y` | 71/71, 23/23, 22/22, 0 violations              | Passed |
| Unit tests / lint / build                                                                            | `npm test`, `npm run lint`, `npm run build`                                         | 44/44, clean, 0 warnings                       | Passed |

## T7 evidence

Details in `docs/WEBSITE_ACTIONS.md`.

| Requirement                                                              | Test                                                                                                               | Result                                                                               | Status |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------ |
| Official skill and runtime inspected                                     | `site_actions.md`, `templates/site-actions.js`, `runtime/actions.js`, `action-transport.js`, `runner.js`, MVP spec | names kept (runtime adds `website_`), schema subset, effects, receipts, output check | Passed |
| Five real actions, schemas, output formats, effects                      | `npm test` (`siteActions.test.mjs`, 14 tests)                                                                      | 4 `read` + 1 `write`, all `local-only`, `outputSchema` on each                       | Passed |
| Tests catch real bugs                                                    | 8 deliberate bugs                                                                                                  | each failed the suite; files restored                                                | Passed |
| Callable through the documented integration                              | `check:actions` (manifest → `loadActionModule` → `buildToolTable` → `dispatchToolCall`)                            | 23/23 on vite preview                                                                | Passed |
| Reads never mutate; save needs the visitor's approval                    | `npm test`, `check:actions`                                                                                        | unchanged state after reads; decline/Escape write nothing; approve saves once        | Passed |
| Security: validation, injection, no URL args, known ids, no private data | `npm test`, `check:actions`                                                                                        | all covered                                                                          | Passed |
| Earlier behaviour unchanged                                              | `check:pages`, `check:state`, `check:routes`, `check:a11y`                                                         | see the final run below                                                              | Passed |

## T8 evidence

Details in `docs/AGENT_NETWORK.md`.

| Requirement                                         | Test                                                                                                                                                                           | Result                                                                                                                                                             | Status |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| Specification and official examples inspected       | MVP spec, `SKILL.md`, `network_design.md`, `templates/network.hocon`, guesthouse example, runner/kernel                                                                        | template structures only; plain delegation (no AAOSA)                                                                                                              | Passed |
| Built with official tooling, resolved JSON produced | `npm run build:network`, `npm run check:network`                                                                                                                               | OK, no errors or warnings; files up to date                                                                                                                        | Passed |
| Valid network, two bounded agents, tool permissions | `tests/agentNetwork.test.mjs` (runtime `validateNetwork`, `buildToolTable`)                                                                                                    | concierge: researcher + save; researcher: 4 reads; partners get none                                                                                               | Passed |
| Real delegation, researcher on real website actions | official `runAgent` + template `ScriptedModel`, the 4 brief requests on live data                                                                                              | trace concierge → researcher; real receipts; unknowns reported as unknown                                                                                          | Passed |
| Tests catch real faults                             | deliberate mutations of the resolved network                                                                                                                                   | each failed the suite; file restored                                                                                                                               | Passed |
| Grounded answers from a real LLM                    | `npm run live:network` (OpenRouter, `openai/gpt-4o-mini`, owner's key)                                                                                                         | run 5: 4/4 PASSED, exit 0; every link in the dataset; claims checked against the data (runs 1–4 found and fixed invented links, missed subjects and empty answers) | Passed |
| Final run                                           | lint, format, build, `npm test`, `check:network`, data, imports, tokens, contrast, runtime, audit, `check:actions`, `check:state`, `check:pages`, `check:routes`, `check:a11y` | clean, 0 warnings, 69/69, OK, OK, 0 vulnerabilities, 23/23, 23/23, 71/71, 22/22, 0 violations                                                                      | Passed |

## T9 evidence

Details in `docs/LLM_CONFIGURATION.md`. Browser tests: `npm run check:assistant -- <url> --live` (headless Chrome, the real assistant page; a local fault-injection router for 401/429/503/dropped stream/slow reply/tool error, and OpenRouter `openai/gpt-4o-mini` with the owner's key for the real runs).

| Requirement                                                  | Test                                                                                                                                                                                                                           | Result                                                                                                    | Status |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ------ |
| Runtime source and skill inspected; routing verified         | `bundle_and_hosting.md`, `templates/site.js`, `index.js`, `engine.js` (`selectTopRouter`), `llm.js`, `byok.js`, `ui.js`, `turn-control.js`, spec §3.1, §4, §5                                                                  | Otari default + BYOK; no publisher-funded route; peers inherit the caller's router                        | Passed |
| Provider choice explained before credentials                 | `docs/LLM_CONFIGURATION.md` §2                                                                                                                                                                                                 | Otari default, OpenRouter via the runtime's Connect button                                                | Passed |
| Runtime integrated; Concierge, Researcher, actions connected | `check:assistant`                                                                                                                                                                                                              | runtime mounts in the React page; trace concierge → researcher → `website_filter_opportunities` succeeded | Passed |
| Successful LLM request (real model)                          | `check:assistant --live`                                                                                                                                                                                                       | answered with CS50x and freeCodeCamp, Somalia eligibility "Not stated"                                    | Passed |
| Invalid key                                                  | mock 401 and real OpenRouter 401                                                                                                                                                                                               | "did not accept the key (HTTP 401). Check the key in ⚙ AI model settings."                                | Passed |
| Missing key                                                  | `check:assistant`, `check:pages`                                                                                                                                                                                               | state "AI provider needed"; setup message; no request to any other host                                   | Passed |
| Rate limit                                                   | mock 429                                                                                                                                                                                                                       | "has reached its limit (HTTP 429). Wait a minute …"                                                       | Passed |
| Provider unavailable                                         | mock 503 and unreachable port                                                                                                                                                                                                  | "is busy or unavailable"; "Couldn't connect to … router"                                                  | Passed |
| Execution failure                                            | invalid tool arguments; dropped stream                                                                                                                                                                                         | tool refused and reported, turn still answers; dropped stream → "Could not finish" with the error         | Passed |
| Cancellation and bounded execution                           | Stop on a slow reply; runtime limits                                                                                                                                                                                           | state Stopped within seconds, request closed, chat usable; 90 s / 24 agent runs / 12 steps shown          | Passed |
| Stop test catches a real fault                               | Stop wiring disabled in the built file                                                                                                                                                                                         | 3 checks failed; file restored                                                                            | Passed |
| Key never exposed                                            | console, page text, URLs, request headers                                                                                                                                                                                      | key only in the Authorization header to the selected router                                               | Passed |
| Final run                                                    | lint, format, build, `npm test`, `check:network`, data, imports, tokens, contrast, runtime, audit, `check:assistant --live`, `check:actions`, `check:state`, `check:pages`, `check:routes`, `check:a11y` (home and /assistant) | clean, 0 warnings, 69/69, OK ×6, 0 vulnerabilities, 40/40, 23/23, 23/23, 67/67, 22/22, 0 violations       | Passed |

## T10 evidence

Details in `docs/PUBLIC_AGENT_FILES.md`. Served with the skill's `serve_site.mjs` from `dist/`.

| Requirement                                                                                       | Test                                                                                                                                                                                 | Result                                                                                                                       | Status                       |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Every file checked against spec §2–§5 and the skill                                               | spec §3.3 table, skill bundle layout                                                                                                                                                 | required and skill files published; optional ones (coded tools, A2A card, `.well-known/nsdeploy/`) not needed and documented | Passed                       |
| Missing file found and added                                                                      | `links.json` (spec §3.3, skill layout); the runtime fetches it on every start, and the SPA fallback would have answered with HTML                                                    | `links.json` published from the template, keyed by the network, no bindings                                                  | Passed                       |
| Resolved network from official tools                                                              | `npm run build:network`                                                                                                                                                              | regenerated files identical to the committed ones; the manifest points to JSON, not the HOCON                                | Passed                       |
| Network schema                                                                                    | the runtime's `validateNetwork`                                                                                                                                                      | 0 errors; every reference exists; every agent reachable from the front agent                                                 | Passed                       |
| Manifest: identity, location, URLs, metadata, inference, peer policy, capabilities, compatibility | `check:public`                                                                                                                                                                       | all consistent with the network, `links.json`, `agent-mcp.json`, `.well-known` and the bridge                                | Passed                       |
| A caller can load the network                                                                     | official `check_partner.mjs`                                                                                                                                                         | "can be called from other sites"                                                                                             | Passed                       |
| Content types and CORS                                                                            | `check:public` over HTTP with `Origin: https://caller.example`                                                                                                                       | 6 artifacts `application/json` + CORS `*`; 7 same-origin files without CORS; sandbox CSP                                     | Passed                       |
| Safe CORS in `vercel.json`                                                                        | `check:public`                                                                                                                                                                       | the same 6 paths as the official server; dropped the unneeded `bridge/agent-manifest.json` rule; no credentials              | Passed                       |
| No secrets, private context, local paths, localhost                                               | scan of 72 published text files                                                                                                                                                      | none                                                                                                                         | Passed                       |
| Checks catch faults                                                                               | 5 injected faults                                                                                                                                                                    | 8 checks failed; restored → 61/61                                                                                            | Passed                       |
| Final run                                                                                         | lint, format, build, `npm test`, `check:network`, data, imports, tokens, contrast, runtime, audit, `check:public`, `check:assistant`, `check:pages`, `check:actions`, `check:routes` | clean, 0 warnings, 69/69, OK ×6, 0 vulnerabilities, 61/61, 32/32, 67/67, 23/23, 22/22                                        | Passed                       |
| Same headers on Vercel                                                                            | deploy + fetch                                                                                                                                                                       | —                                                                                                                            | Not tested (deployment task) |

## T11 evidence

The full audit, with one row per requirement, is `docs/COMPLIANCE_AUDIT.md`. Summary:

| Area                                                                               | Validators                                                                | Result                                                                                                                         | Status            |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| Official runtime tests on this site's runtime                                      | `npm run test:official` (reference tests, mirrored with `public/runtime`) | 147/147, 0 skipped                                                                                                             | Passed            |
| Official linking tests on this site's runtime                                      | same                                                                      | 60 passed, 3 skipped (reference repo has no tour site)                                                                         | Passed            |
| Official linking Chrome check                                                      | same, `--chrome-linking`                                                  | port 8081 held by another session's process                                                                                    | Blocked           |
| Another origin loads and runs this network                                         | `check:peer` (official caller, build, server and router)                  | 35/35: consent first, decline sends nothing, denied origin, exact name, invalid network, key and router isolation, no sly_data | Passed            |
| Public files                                                                       | `check:public`, official `check_partner.mjs`                              | 63/63; "can be called from other sites"                                                                                        | Passed            |
| Assistant                                                                          | `check:assistant` (Chrome and Edge)                                       | 40/40, including step limit, Delete setup and CSP                                                                              | Passed            |
| CSP (spec §4 SHOULD)                                                               | was missing                                                               | added at build; every suite runs under it with 0 violations                                                                    | Passed (fixed)    |
| Step limit reported as failure (spec §5)                                           | trace and `runner.js`                                                     | official runtime returns empty text, span ok; mitigated in `result_rules`                                                      | Failed (upstream) |
| Firefox, Safari; public HTTPS; real key under the CSP; untrusted peer instructions | —                                                                         | not available or not deterministic                                                                                             | Not tested        |

## T12 evidence

Full evidence in `docs/PEER_INTEROPERABILITY.md`. Peer: Opportunity Compass, another team's
network on `https://opportunity-compass.github.io`.

| Check                                                                                  | Result                                                                                                                                                                                                                                      | Status |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Official `check_partner.mjs` on Compass from this origin                               | "can be called from http://localhost:4173"                                                                                                                                                                                                  | Passed |
| `check:partner` (real Compass over the internet, official MockRouter), Chrome and Edge | 42/42 each: card first (0 requests before), Compass's network run locally, its bridge read on its origin, result in its published data, visitor's router and model, no key, cookie or private note to Compass, limit, decline, policy error | Passed |
| Official build, `check:network`                                                        | no warnings; concierge 4,983 characters                                                                                                                                                                                                     | Passed |
| `check:public`                                                                         | 64/64 (allowed_peers, link label, CSP frame-src)                                                                                                                                                                                            | Passed |
| `check:peer`, `test:official`                                                          | 35/35; 147/147 and 60 + 3 skipped                                                                                                                                                                                                           | Passed |
| `npm test`                                                                             | 71/71                                                                                                                                                                                                                                       | Passed |
| Browser suites, Chrome and Edge                                                        | assistant 40, actions 23, pages 67, state 23, routes 22, a11y 0 violations                                                                                                                                                                  | Passed |
| Same flow on a real model (`check:partner -- --live`, OpenRouter `openai/gpt-4o-mini`) | 50/50: after the card, the real concierge asked Compass and Compass ran its bridge read; the visitor got the real call RESILIOUS-DC04; the key went only to the router; `.env.local` deleted                                                | Passed |

## T13 evidence

Threat model in `docs/THREAT_MODEL.md`, controls in `docs/SECURITY.md`, results and findings in
`docs/SECURITY_TEST_RESULTS.md`. No Critical or High finding.

| Check                                                                                                                                                                                         | Result                                                              | Status                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------- |
| `check:security` (attacks in the browser, headers, clickjacking), Chrome and Edge                                                                                                             | 63/63 each                                                          | Passed                |
| `check:security-static` (sinks, secrets in all history, supply chain, npm audit)                                                                                                              | 40/40; mutation test caught a planted sink and key                  | Passed                |
| `npm test` (8 security tests: fuzz, key hiding, partner time limit)                                                                                                                           | 79/79                                                               | Passed                |
| `check:public`, `check:partner`, `check:peer`, `test:official`                                                                                                                                | 64/64; 42/42; 35/35; 147/147 and 60 + 3 skipped                     | Passed                |
| Browser suites (assistant 40, actions 23, pages 67, state 23, routes 22, a11y)                                                                                                                | all passed                                                          | Passed                |
| Fixed: SEC-01 clickjacking (Medium), SEC-02 headers, SEC-03 local-network links (Low)                                                                                                         | `vercel.json`, `opportunity-schema.js`                              | Passed                |
| Fixed after review: SEC-04 history rewrite (force-push approved), SEC-05 time limits, SEC-06 empty answer, SEC-07 key hiding, SEC-09 message cap, SEC-14 Stop for partner calls, more headers | `site.js`, `core/redact.js`, `core/network-guard.js`, `vercel.json` |
| Residual: Informational only (SEC-08 BYOK by design, SEC-10 dev cookie, SEC-11, SEC-13 real headers on the deployment, GitHub cache of the old commit)                                        | documented                                                          | Not tested / accepted |

## T14 evidence

Test plan in `docs/TESTING.md`; results, findings and the release checklist in `docs/QA_REPORT.md`.

| Check                                                                                     | Result                                                                             | Status                      |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------- |
| `npm run qa`, Chrome                                                                      | 33 of 34 suites                                                                    | Passed, except the next row |
| `validate:data -- --online`                                                               | 38 of 40 source addresses answer; 2 on daad.de cannot be reached from here (QA-07) | Failed                      |
| `npm run qa -- --browser`, Edge                                                           | 20 of 20 suites                                                                    | Passed                      |
| New: `test:components` 68, `check:journeys` 74, `check:build` 15                          | all passed                                                                         | Passed                      |
| Fixed: QA-01 to QA-06 (untrue page text, contrast, approval dialog race, obsolete header) | tests fail without the fixes                                                       | Passed                      |
| A real model                                                                              | no key in T14                                                                      | Not tested                  |

## T15 evidence

Live: https://somali-opportunity-network.pages.dev/ (Cloudflare Pages, free plan). Hosting choice, limitations, settings and full evidence in `docs/DEPLOYMENT.md`.

| Check                                                                                                   | Result                                                            | Status     |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------- |
| Vercel `*.vercel.app` reachable from Somalia                                                            | Timed out on the development network (both Vercel address ranges) | Not chosen |
| Public HTTPS, HTTP redirect, HSTS                                                                       | 301 to https; HSTS set                                            | Passed     |
| Deployed files equal the tested build                                                                   | 115/115 identical (SHA-256)                                       | Passed     |
| `check:public` live; official `check_partner.mjs` live                                                  | 65/65; OK                                                         | Passed     |
| Live browser suites: routes, state, actions, pages, assistant, a11y (9 addresses)                       | 22, 23, 24, 67, 40; 0 violations                                  | Passed     |
| `check:journeys --site`, `check:security --site`, `check:partner --site`                                | 74/74, 63/63, 42/42                                               | Passed     |
| Fixed: DEP-01 host's default CORS header on every file; DEP-02 to DEP-05 test changes for the real host | `public/_headers`, scripts                                        | Passed     |
| A real model on the live site                                                                           | no key in T15                                                     | Not tested |

## T17 evidence

| Check                                                                                                                                   | Result                                                  | Status |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------ |
| Schema v3: optional `requirements` (open, education, work_experience, language, age, other) and `documents`, each with wording and page | `public/core/opportunity-schema.js`; 4 new schema tests | Passed |
| 11 existing records given requirements (4 with documents) from official pages read on 2026-12-19                                        | `validate:data`: 16 records, 0 problems                 | Passed |
| 4 new records: IsDB ICF undergraduate, IsDB M.Sc., IsDB MSP PhD (Somalia named in the official booklets), Harvard CS50P                 | 7 of 16 records now confirmed for Somalia               | Passed |
| `validate:data -- --online`                                                                                                             | 48/50 HTTP 200; the 2 DAAD addresses 503 (QA-07)        | Passed |
| `npm test`, `test:components`, lint, format, imports, tokens, network, runtime, security-static, build, check:build                     | 84/84; all OK                                           | Passed |
| Browser suites on the build: pages, state, actions, routes, journeys, assistant, security                                               | 67, 23, 24, 22, 77, 40, 63: all passed                  | Passed |
| `check:a11y` on /assistant, /opportunities and four detail pages                                                                        | 0 problems after the fix below                          | Passed |
| Fixed: the Somalia quote's "Source" caption used `ink-muted` on `sunken` (3:1, below 4.5:1); now `ink`                                  | axe color-contrast on scholarship detail pages          | Passed |
| Candidates left out (not verifiable)                                                                                                    | 12 listed in `DATA_SOURCES.md` §5                       | Passed |

## T18 evidence

| Check                                                                                                                                | Result                                                       | Status |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ------ |
| `public/core/readiness.js`: each requirement met / not_met / unknown, verdicts, best-fit order; reasons never repeat profile values  | `tests/readiness.test.mjs` 7 tests                           | Passed |
| `public/core/profile-store.js`: validation, browser storage only, delete, tampered storage ignored, blocked storage, other tabs      | `tests/profileStore.test.mjs` 8 tests                        | Passed |
| Action `check_my_readiness` (read, local-only): missing profile → profile page; ids → each requirement; no profile values in results | `tests/siteActions.test.mjs` +3, `check:actions` 25/25       | Passed |
| Network: the researcher has the tool; the concierge delegates "do I qualify" and stays within the 5,000-character budget             | `build:network` no warning; `tests/agentNetwork.test.mjs` +1 | Passed |
| `/profile` page, requirements panel and documents on detail pages, "hide where my profile misses" filter                             | `tests/components/profile.test.jsx` 9 tests; 86/86           | Passed |
| `npm test`; lint, format, imports, tokens, contrast, network, runtime, security-static, validate:data, build, check:build            | 103/103; all OK                                              | Passed |
| Browser suites: pages, state, actions, routes, journeys, assistant, security                                                         | 67, 23, 25, 22, 77, 40, 63                                   | Passed |
| `check:a11y` on /profile, detail pages, /opportunities, /assistant, also with a seeded profile (new `--with-profile` option)         | 0 problems                                                   | Passed |

## T18 follow-up: returning visitors, shared devices, recently viewed

There is no account and no server, by design: the site is static and keeps personal answers
off any server. So "the same person" means "the same browser on the same device".

| Change                                                                                                                                        | Evidence                                                       | Status |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------ |
| Profile page shows when the profile was saved and how long it is kept                                                                         | `profile.test.jsx` "a returning visitor"                       | Passed |
| "Shared or public device" option: the profile is kept in `sessionStorage` only, forgotten when the tab closes; moved, never copied            | `profileStore.test.mjs` shared-device test; `profile.test.jsx` | Passed |
| Recently viewed: the last 6 opened opportunities on the Opportunities page, newest first, unknown or tampered ids dropped, Clear button       | `profile.test.jsx` 4 tests                                     | Passed |
| Suites: npm test 104, components 92, pages, state, actions, routes, journeys, assistant, security; a11y with a seeded profile and recent list | all passed, 0 a11y problems                                    | Passed |

## Optional accounts (Sign in with Google + Cloudflare D1)

Requested by the owner on 2026-12-19, before T19. Details and setup are in `docs/ACCOUNTS.md`.

| Change                                                                                            | Evidence                                                     | Status            |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------- |
| Server: Google OAuth (PKCE, state, nonce), hashed sessions, CSRF, rate limits, validation, delete | `tests/accounts.test.mjs` (24)                               | Passed            |
| Browser: account card, merge on first sign-in, then sync; sign out clears the browser             | `tests/components/account.test.jsx` (9)                      | Passed            |
| Static: only fixed `/api/` paths and Google's token address are called                            | `check:security-static` 42                                   | Passed            |
| Function bundles with no Node imports; answers `available:false` without settings                 | rolldown bundle run                                          | Passed            |
| All browser suites and a11y (card hidden, and shown signed-out)                                   | pages, state, actions, routes, journeys, assistant, security | Passed            |
| Live sign-in                                                                                      | Needs the owner's Google client and D1 binding               | Waiting for setup |

## T19 evidence: application planner

| Change                                                                                                                             | Evidence                                                     | Status |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------ |
| `public/core/plan-store.js`: document ticks (`son:plan:v1`), validation, tampered storage ignored; deadline status; next step      | `tests/plan.test.mjs`                                        | Passed |
| Saved page = plan: summary (saved, next confirmed deadline, documents left), deadline badge, checklist, readiness, next step       | `tests/components/pages.test.jsx` "Saved page plan"; browser | Passed |
| `.ics` calendar: confirmed dates only, all-day events, alarms 14 and 3 days before, escaped text, 75-octet lines, CRLF             | `tests/plan.test.mjs`; downloaded and read in Chrome         | Passed |
| Action `get_my_plan` (read, researcher only); changes nothing; concierge stays within 5,000 characters                             | `tests/siteActions.test.mjs` +2; `check:actions` 25/25       | Passed |
| Account sync keeps ticks (`user_data.plan`, added to older databases); merging keeps ticks from both sides; bad plans refused      | `tests/accounts.test.mjs` +1; `account.test.jsx`             | Passed |
| All suites: npm test 152, components 110, pages, state, actions, routes, journeys, assistant, peer 36, public 67, a11y both themes | all passed                                                   | Passed |

## T20 evidence: Somali and English interface

| Change                                                                                                                        | Evidence                                                   | Status |
| ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------ |
| `src/lib/i18n.js` + `locales/so.js`: every page, the header, footer, dialogs and the calendar file in Somali                  | `check:i18n` (486 texts, no missing or unused entry)       | Passed |
| Header button (SO / EN, in the menu below 640 px), `?lang=`, stored choice, `<html lang>` before the first paint              | `tests/components/i18n.test.jsx`; Chrome at 320 to 1280 px | Passed |
| Readiness reasons and next steps from `public/core` translated through `{name}` entries; Somali month names                   | `i18n.test.jsx` (every reason for four profiles)           | Passed |
| Somali dictionary loaded only when chosen: first JavaScript stays 114.5 kB gzip                                               | `check:build`                                              | Passed |
| Agents answer in the visitor's language and ask each other in English; a Somali sample query                                  | `build:network` no warning; `check:network`                | Passed |
| All suites: npm test 152, components 131, routes, pages, state, actions, assistant, journeys, security, peer, public 67, a11y | a11y dark, light, Somali, Somali light: 0 problems         | Passed |

## One theme (2026-12-24)

The light theme and the header theme button were removed: the site is Brand 3 dark only
(`docs/DESIGN_SYSTEM.md` §8). `check:contrast` checks the one theme (54 pairs); every browser
suite and `check:a11y` (English, Somali, with a profile) pass.

## Known issues and notes

- The live dataset has 18 verified records, with structured requirements and documents where the official pages state them (schema v3, T17, `docs/DATA_SOURCES.md`). Fictional demonstration records remain only as the test fixture `tests/fixtures/demo-opportunities.json`.
- `npm run validate:data` uses today's date: it will fail after the CS50x term ends (2027-06-30) and when records pass 180 days (2027-06-11). That is intended: re-verify, then update.
- The assistant page runs the official runtime (T9). Without a key it says so, sends nothing and offers a labelled recorded example; there is no site-funded model route (it would need a proxy with spending caps).
- Stop (T9) aborts model calls through the runtime's own `signal` option; website reads already running finish. The runtime itself has no turn cancel, only steering.
- Official runtime finding (T11): an agent that reaches `max_steps` returns empty text with an ok span (`runner.js`). Reported in `COMPLIANCE_AUDIT.md`; mitigated in the network's `result_rules`.
- `check:state` now evaluates in its test frame through DevTools (`evaluateInFrame`), because the page's CSP forbids `eval` (T11).
- `check:pages` replaced its T4 placeholder checks with the real page's structure (71 → 67 checks); `check:assistant` covers the turns.

- `public/agent-manifest.json` lists the T8 network; since T12 `allowed_peers` holds Opportunity Compass's origin only.
- Website writes: the pinned runtime asks only before `irreversible` actions, while the specification asks before writes too. The site's own approval dialog closes that gap for `save_opportunity` (`docs/WEBSITE_ACTIONS.md` §4).
- The T1 spike files were removed in T5; the real store (`public/core/opportunity-store.js`) replaced them.
- The design-system reference sheet moved to `/design-system` (not in navigation, `noindex`).
- Unknown paths return HTTP 200 with the not-found page (a static SPA "soft 404"); the page sets `noindex`.
- The official `serve_site.mjs` has no history fallback, so deep links are tested with `vite preview` / `vite dev`, which behave like the Vercel rewrite.
- The build ships every Fontsource subset (woff2 + woff, ~0.8 MB on disk). Browsers download only the subsets a page needs (unicode-range), but the dist is larger; trimming subsets can be done in T13.
- The `LICENSE` copyright line is a placeholder until the owner name is confirmed.
- Devpost rules, deadline and the 17 December office-hour answers: read by the owner on 2026-12-28.

## UI redesign evidence (before T16)

Requested by the owner after T15: a more professional, clean and smooth look on every page, with
animation and 3D, keeping the brand colours. Palette unchanged; new tokens are translucent forms
of forest, pine, amber, sage and ivory, plus shadow, radius and motion steps
(`docs/DESIGN_SYSTEM.md` §4 and §4a). 3D and motion are CSS only (`src/styles/effects.css`,
`hooks/usePointerTilt.js`), off for reduced motion. Page text, headings and structure unchanged.

| Check                                | Result                                                      |
| ------------------------------------ | ----------------------------------------------------------- |
| lint, format, imports                | clean                                                       |
| check:tokens / check:contrast        | 59 colour tokens, tokens only / 49 pairs pass               |
| build + check:build                  | 15/15; first CSS 11.0 kB gzip (limit 25), JS 110.5 kB (130) |
| test / test:components               | pass / 68 passed                                            |
| check:pages                          | 67/67                                                       |
| check:a11y (9 addresses)             | 9/9 clean (desktop, mobile, mobile menu)                    |
| routes / state / actions / assistant | 22 / 23 / 24 / 40                                           |
| check:security / check:journeys      | 63 / 74                                                     |

Found and fixed during the work: a translucent sticky header let ivory show through behind the
amber "NETWORK" wordmark, failing axe contrast on every page; the header is now solid forest.

Screenshots: `docs/screenshots/redesign-home-desktop.png`, `redesign-detail-desktop.png`,
`redesign-opportunities-mobile.png`.

## R1 evidence (final review fixes, 2026-12-29)

| Fault found                                                                    | Fix                                                                                                                     | Evidence                                                                           |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| "Connect with Otari" opened a 404 (Otari moved its sign-in)                    | Runtime updated to upstream main, 39 files unchanged                                                                    | `verify:runtime`; `otariConnect.test.mjs`; daily live check of the sign-in address |
| The search box's own example found nothing                                     | Search reads descriptions and eligibility, skips small words, knows common Somali words, and offers the closest records | `opportunityQuery.test.mjs` runs the example on the live data                      |
| The home page led with a closed scholarship                                    | Dated and open records first (`src/lib/featured.js`)                                                                    | `featured.test.mjs`                                                                |
| Two of three suggested questions had no record                                 | New questions, each tested against the live data                                                                        | `opportunityQuery.test.mjs`                                                        |
| An English question was answered in Somali                                     | The page tells the front agent the language of the newest message                                                       | `replyLanguage.test.mjs`, `check:assistant`                                        |
| A secondary-school leaver was offered master's awards, and loans were left out | A `level` filter; loans hidden by a cost filter are returned apart                                                      | `siteActions.test.mjs`; real runs on two models                                    |
| No way to see the agents without a key                                         | A labelled recorded run in each language                                                                                | `recordedRuns.test.mjs`                                                            |
| Security documents said "no server, no accounts"                               | Corrected with the optional accounts of 19 December                                                                     | `SECURITY.md`, `THREAT_MODEL.md`                                                   |

## R2 evidence (demo mode and clear messages, 2026-12-29)

| Change                                                                                      | Evidence                                                                |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| The chat answers common questions with no key, on a labelled script                         | `demoModel.test.mjs` (official runner, live records); `check:assistant` |
| Off-topic, unclear and impossible requests get a message in the visitor's language          | The same tests; three real-model questions                              |
| A provider's refusal is explained in Somali or English; no credit ends the question at once | `providerHelp.test.mjs`; `check:assistant`                              |
| Agents say "not stated" instead of guessing requirements                                    | `agentNetwork.test.mjs`; one real-model run                             |

## R3 evidence (nine more records, 2026-12-29)

| Change                                                                           | Evidence                                                                |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 27 records: seven more scholarships (four for a bachelor's) and two free courses | `validate:data`; each official page read on the day (`DATA_SOURCES.md`) |
| A third label for a country group that includes Somalia but does not name it     | `opportunitySchema`, `siteActions` tests                                |
| "What should I prepare?" is answered with the provider's documents               | `demoModel.test.mjs`; `get_opportunity_details` returns `documents`     |
