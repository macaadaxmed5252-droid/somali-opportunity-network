# Project progress

Statuses: Not tested · Passed · Failed · Blocked. A row is Passed only with evidence.

## Task log

| Task | Name                                                | Status      | Date       |
| ---- | --------------------------------------------------- | ----------- | ---------- |
| T1   | Project foundation and official runtime integration | Complete    | 2026-12-13 |
| T2   | Design tokens, fonts, logo, layout                  | Not started | —          |

## T1 evidence

Environment: Node v25.2.1 (the skill requires 22+), npm 11.6.2, git 2.51.2, Windows 11. Vite 8.4.2.

| Requirement                          | Test                                                                                                                         | Result                                                                                                                                                 | Evidence                                                                        | Status           |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ---------------- |
| Dependencies install                 | `npm install`                                                                                                                | 0 vulnerabilities                                                                                                                                      | `npm audit`: "found 0 vulnerabilities"                                          | Passed           |
| Production build                     | `npm run build`                                                                                                              | 0 errors, 0 warnings                                                                                                                                   | 18 modules, `dist/assets/index-*.js` 221 kB                                     | Passed           |
| Lint / format                        | `npm run lint`, `npm run format:check`                                                                                       | clean                                                                                                                                                  | exit 0                                                                          | Passed           |
| Runtime unchanged                    | `npm run verify:runtime`                                                                                                     | 39/39 files identical to upstream git blobs at `c664b0f`                                                                                               | tree SHA-256 `fa5eb70e60145d3f8a26dc4f89fb00a72f608b49b5dcbea1c5c6325c538b3752` | Passed           |
| Integrity check catches tampering    | Append one line to `public/runtime/README.md`                                                                                | exit 1, "hash differs … README.md"; restored → exit 0                                                                                                  | console output                                                                  | Passed           |
| Runtime copied into `dist` unchanged | hash `dist/runtime` against the lock                                                                                         | 39 identical, 0 different                                                                                                                              | console output                                                                  | Passed           |
| Dev server serves public modules     | `vite` + curl                                                                                                                | `/`, `/core/spike-store.js`, `/runtime/index.js`, `/spike-actions.js` → 200 `text/javascript`                                                          | curl                                                                            | Passed           |
| Runtime loads in the browser (dev)   | headless Chrome (CDP)                                                                                                        | `import("/runtime/index.js")` → exports `ActionRegistry, AgentNetwork, ChatMessageType, Engine, TraceBus, boot, mountApp, parseHocon, validateNetwork` | CDP report, 0 console errors                                                    | Passed           |
| One store instance (dev)             | React id = page-script id = id returned by an action run through the runtime's `loadActionModule` + `ActionRegistry.execute` | `qjpqlo7u` ×3. Counter 0→1 (page script), 1→2 (runtime action, receipt `succeeded`), and React re-rendered both times                                  | CDP report                                                                      | Passed           |
| Same checks on production build      | `serve_site.mjs dist --port 8090` + CDP                                                                                      | ids `hof6vz68` ×3, runtime loaded, 0 problems                                                                                                          | CDP report                                                                      | Passed           |
| `sandbox-worker.js` CSP (local)      | `curl -I` via `serve_site.mjs`                                                                                               | `default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'`                                                                          | curl                                                                            | Passed           |
| Vercel headers                       | deploy + curl                                                                                                                | —                                                                                                                                                      | —                                                                               | Not tested (T14) |
| Secrets                              | scan of tracked files + `.gitignore` check                                                                                   | no secrets. `.env*` ignored, only `.env.example` tracked                                                                                               | see T1 report                                                                   | Passed           |

## Known issues and notes

- `serve_site.mjs` prints "dist has no agent-manifest.json". This is expected until T8.
- Spike files (`public/core/spike-store.js`, `public/spike-check.js`, `public/spike-actions.js`,
  `src/hooks/useSpikeStore.js` and the spike UI in `src/App.jsx`) prove the integration. They
  are removed in T5, when the real store replaces them.
- `public/favicon.svg` is a placeholder until the logo (T2).
- The `LICENSE` copyright line is a placeholder until the owner name is confirmed.
- Unverified: Devpost rules and deadline (HTTP 403 to automated fetches).
