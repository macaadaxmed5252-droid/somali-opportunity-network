# Production deployment (T15)

Deployed and tested on 2026-12-15. Statuses: **Passed**, **Failed**, **Blocked**, **Not tested**.
Nothing is Passed without evidence.

## 1. Result

**The site is live on public HTTPS and passed every validation run on the public address.**
Anyone can open it without an account or a payment.

| What                      | URL                                                                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Website                   | https://somali-opportunity-network.pages.dev/                                                                                                        |
| Assistant                 | https://somali-opportunity-network.pages.dev/assistant                                                                                               |
| Manifest                  | https://somali-opportunity-network.pages.dev/agent-manifest.json                                                                                     |
| Resolved network JSON     | https://somali-opportunity-network.pages.dev/somali_opportunity_network.network.json                                                                 |
| Link bindings             | https://somali-opportunity-network.pages.dev/links.json                                                                                              |
| Agent MCP card            | https://somali-opportunity-network.pages.dev/agent-mcp.json                                                                                          |
| Discovery files           | https://somali-opportunity-network.pages.dev/.well-known/nsdeploy.json, https://somali-opportunity-network.pages.dev/.well-known/nsdeploy-agent.json |
| Action bridge             | https://somali-opportunity-network.pages.dev/bridge/action-bridge.html (the host redirects it to `/bridge/action-bridge`, §4)                        |
| Network address for peers | `https://somali-opportunity-network.pages.dev/somali_opportunity_network`                                                                            |
| Source                    | https://github.com/macaadaxmed5252-droid/somali-opportunity-network (branch `main`)                                                                  |

A site that wants to call this network adds the network address above to an agent's `tools`
and the origin `https://somali-opportunity-network.pages.dev` to its `allowed_peers`. The
official `check_partner.mjs` prints these lines (§6).

## 2. Hosting choice

The site and its agents need no backend (`ARCHITECTURE.md` §1): they are static files plus response
headers. Only the optional accounts use a server function and a database (`ACCOUNTS.md`).
The model runs on the visitor's own key, from the visitor's browser straight to the provider
they choose, and partner networks run in the same browser. A server for them would add only cost
and an attack surface.

| Host                             | Evaluated                                                                                                                                                                                                                                                                                                                                                                                  | Result                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Vercel (`*.vercel.app`)          | The project was built for it (`vercel.json`). From the development network in Somalia, every `*.vercel.app` address timed out, the owner's existing Vercel projects included. Vercel's DNS answers `64.29.17.x` and `216.198.79.x`; neither range is reachable from that network, while the same sites answer through Vercel's `76.76.21.21` (`curl --resolve`). `vercel.com` itself loads | Not chosen: the audience may not reach it |
| Cloudflare Pages (`*.pages.dev`) | Reachable from the same network (served from Cloudflare's Marseille edge to a visitor located in Somalia: `/cdn-cgi/trace` shows `colo=MRS`, `loc=SO`, TLS 1.3). Free plan, headers file, Git deploys, SPA fallback                                                                                                                                                                        | **Chosen**                                |
| GitHub Pages                     | Reachable, but no custom headers: no `frame-ancestors`, no per-file CORS, no worker CSP                                                                                                                                                                                                                                                                                                    | Not chosen                                |
| Netlify, Firebase Hosting        | Reachable; would also work                                                                                                                                                                                                                                                                                                                                                                 | Not needed                                |

Only one network in Somalia was tested. The vercel.app result may differ on other providers;
the choice avoids depending on it.

### Architecture

```text
GitHub main ──push──▶ Cloudflare Pages build (npm ci; verify:runtime; build; check:build)
                                   │ dist/ + _headers
                                   ▼
            Cloudflare edge, HTTPS (HTTP is redirected with 301)
                                   │ static files and headers only
                                   ▼
                          Visitor's browser
            ├── React app + official runtime (same origin)
            ├── AI provider the visitor chose (OpenRouter, Otari, …) on the visitor's key
            └── partner network Opportunity Compass, after a consent card
                (its files from opportunity-compass.github.io; its bridge in a frame)
```

- Every push to `main` builds and publishes production. The redeploy after commit `4bd51f1`
  was live within about 30 seconds of the push.
- The build needs no environment variables. For the optional accounts the host holds the Google
  client ID, the Google client secret (encrypted) and the D1 binding (`.env.example`).
- `public/_headers` gives the same headers as `vercel.json`. `vercel.json` stays as the
  reference that the local test servers apply, and `check:public` compares the two files for
  16 paths, so they cannot drift apart.

### Cost

The Cloudflare Pages Free plan has no charge: 500 builds a month, one build at a time,
20,000 files per site, 25 MiB per file ([limits](https://developers.cloudflare.com/pages/platform/limits/)).
This site has 116 files (3.3 MB). Static requests use no Pages Functions. No payment method was
added and nothing was bought.

## 3. Host settings

Set once in the Cloudflare dashboard by the owner (Workers & Pages → Create → Pages → Import an
existing Git repository). No credential was shared in chat.

| Setting                | Value                                                               |
| ---------------------- | ------------------------------------------------------------------- |
| Project name           | `somali-opportunity-network`                                        |
| Production branch      | `main`                                                              |
| Framework preset       | None                                                                |
| Build command          | `npm run verify:runtime && npm run build && npm run check:build`    |
| Build output directory | `dist`                                                              |
| Environment variables  | none                                                                |
| Node.js                | the build image default, 22.23.4 (the project needs 22.22 or newer) |

The build fails, and nothing is published, if the runtime differs from the pinned upstream
bytes, if the data breaks the publishing rules, or if the built files differ from `public/`.
`npm run build` runs `validate:data` first (the `prebuild` script, V-3): every record must
be valid and verified, no fixed deadline may have passed and no check may be older than 180
days. A record that goes stale therefore stops the next deploy until it is verified again.

GitHub Actions (`.github/workflows/ci.yml`) runs the offline checks on every push and pull
request: lint, format, tokens, imports, contrast, unit and component tests, the runtime pin,
the data rules, the build and the static security checks.

## 4. Limitations of this hosting

| Limitation                                                                                                                       | Effect                                                                                                                                             | Handling                                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Single-page fallback: any path without a file is answered with `index.html` and status 200, including a missing `.json` or `.js` | A caller asking for a file the site does not have gets HTML, not 404. The not-found page itself is a "soft 404" (as before, `PROJECT_PROGRESS.md`) | Accepted. A caller's JSON parse fails, so nothing is mistaken for data. Cloudflare can return 404 only through `404.html` files per folder, which would need build changes                                             |
| `.html` pages are redirected to the address without `.html` (308): `/bridge/action-bridge.html` → `/bridge/action-bridge`        | The manifest's bridge address answers with a redirect                                                                                              | Same origin, same file. The official `check_partner.mjs` warns and says "The runtime follows it"; the bridge loaded in a frame in `check:security` and `check:public` checks the target. Cannot be turned off on Pages |
| Cloudflare sends `Access-Control-Allow-Origin: *` on every file by default                                                       | Found on the first deployment: site code, data and pages were readable by any site's scripts                                                       | **Fixed** in `4bd51f1`: the site-wide rule detaches it; only the six public agent files set it again. `check:public` now models the default                                                                            |
| Encoded `../` in a path (`/opportunities/..%2F..%2Fetc`) is refused by Cloudflare with 400                                       | The site's own not-found page is not shown for that address                                                                                        | Accepted (safer). `check:journeys` accepts 400 for that address only                                                                                                                                                   |
| `.hocon` is served as `application/octet-stream`                                                                                 | Only the authoring source; the runtime reads the `.network.json`                                                                                   | None needed                                                                                                                                                                                                            |
| Cloudflare adds `Nel` and `Report-To` (network error reports to Cloudflare, failures only)                                       | The host learns about failed loads; no page content                                                                                                | Documented; the host already sees every request                                                                                                                                                                        |
| Chrome's Local Network Access                                                                                                    | A visitor who uses an AI router on their own computer (`http://localhost`) gets a Chrome permission prompt on the public site                      | Expected browser behaviour; providers on the internet are not affected. The tests grant the permission as a visitor who clicks Allow (`page.allowLocalNetwork`)                                                        |
| No custom domain                                                                                                                 | The address is `*.pages.dev`                                                                                                                       | A domain can be added later in the dashboard (it would cost a registration)                                                                                                                                            |

## 5. Before deployment

| #   | Review                    | Evidence                                                                                                                                          | Status             |
| --- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| 1   | Production build          | `npm run build` 0 errors, 0 warnings; `check:build` 15/15                                                                                         | Passed             |
| 2   | Environment configuration | No variable or secret needed; `.env*` ignored; only `.env.example` tracked                                                                        | Passed             |
| 3   | No secrets committed      | `check:security-static` 40/40 (tracked files and the whole git history); scan of 75 published text files in `check:public`                        | Passed             |
| 4   | Public agent resources    | `check:public` 64/64 locally on the official `serve_site.mjs`                                                                                     | Passed             |
| 5   | Official runtime          | `verify:runtime`: byte-identical to the pinned upstream; `test:official` 147/147 and 60 + 3 skipped                                               | Passed             |
| 6   | CORS and security headers | `check:security` 63/63 with `vercel.json` applied; `_headers` written to match, checked by `check:public`                                         | Passed             |
| 7   | Public data               | `validate:data` passes for all 12 records. Online: 38 of 40 source addresses answer; the two daad.de addresses (QA-07) time out from this network | Passed, QA-07 open |
| 8   | Compliance audit          | `COMPLIANCE_AUDIT.md`: the open rows were the deployment rows, closed in §6                                                                       | Passed             |
| 9   | Security report           | `SECURITY_TEST_RESULTS.md`: no open Critical, High or Medium finding; SEC-13 (real host) closed in §6                                             | Passed             |

The full `npm run qa` was started on 2026-12-14 and stopped by Claude Code for low memory on this
computer. Every suite up to `check:security` had passed; `check:journeys` had not finished. Each
suite was then run on its own, locally and on the live site (§6).

## 6. Validation after deployment

All checks ran against `https://somali-opportunity-network.pages.dev` from Windows 11, Node
v25.2.1, headless Chrome, on 2026-12-15, at commit `4bd51f1` (the test-only script changes after
it do not change `dist/`).

| Area                                | Test                                                                                                          | Result                                                                                                                                | Status     |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Public HTTPS                        | `curl http://…` and `https://…`                                                                               | HTTP → 301 → HTTPS; HSTS `max-age=63072000; includeSubDomains`                                                                        | Passed     |
| Deployed files are the tested build | SHA-256 of every file in local `dist/` against the live copy                                                  | 115 of 115 identical                                                                                                                  | Passed     |
| Homepage and all routes             | `curl` of 10 addresses; `check:routes`                                                                        | All 200 `text/html`; 22/22                                                                                                            | Passed     |
| Content types                       | `curl`                                                                                                        | JSON `application/json`, modules `application/javascript`, SVG `image/svg+xml`                                                        | Passed     |
| Manifest, network JSON, agent files | `check:public -- <live>`                                                                                      | 65/65: status, type, CORS on exactly six files, schema, validator, cross-references, CSP, no secrets                                  | Passed     |
| Official partner check              | `check_partner.mjs <live>/somali_opportunity_network` (also `--origin https://opportunity-compass.github.io`) | OK: can be called from other sites (warning: bridge redirect, followed by the runtime)                                                | Passed     |
| CORS                                | `curl` with an `Origin`; `check:public`; `check:security`                                                     | `*` on the 6 agent files, none on pages, code, data, runtime or bridge (after `4bd51f1`)                                              | Passed     |
| Security headers, clickjacking      | `check:security --site <live>`                                                                                | 63/63: an attacker origin cannot frame `/`, `/assistant`, `/saved`; the bridge still frames; XSS and injected-write attacks fail      | Passed     |
| Runtime and LLM configuration       | `check:assistant -- <live>`                                                                                   | 40/40: runtime boots, setup, no-key message, provider 503, Stop ends the turn                                                         | Passed     |
| Agent actions                       | `check:actions -- <live>`                                                                                     | 24/24                                                                                                                                 | Passed     |
| Agent delegation                    | `check:assistant`, `check:journeys --site <live>` (runtime trace)                                             | Concierge → researcher; each agent offered only its own tools                                                                         | Passed     |
| Shared state                        | `check:state -- <live>`                                                                                       | 23/23                                                                                                                                 | Passed     |
| Peer integration (real partner)     | `check:partner --site <live>`: Opportunity Compass over the internet, official MockRouter                     | 42/42: consent card, fetch-and-run-locally, bridge read on Compass's origin, nothing private sent, denial when not allowed            | Passed     |
| User journeys and error states      | `check:journeys --site <live>`                                                                                | 74/74: search, eligibility, compare, details, save and unsave, partner decline, provider down, bad input, missing data                | Passed     |
| Mobile and responsive               | `check:pages -- <live>` (7 widths, 320 to 1920 px); `check:a11y` screenshots                                  | 67/67, no overflow. Screenshots: `screenshots/t15-live-home-desktop.png`, `t15-live-home-mobile.png`, `t15-live-assistant-mobile.png` | Passed     |
| Accessibility                       | `check:a11y` on 9 live addresses (axe WCAG 2.2 A/AA, keyboard, mobile)                                        | No violation                                                                                                                          | Passed     |
| Reachable from Somalia              | `curl` from the development network                                                                           | 200 from Cloudflare (`colo=MRS`, `loc=SO`)                                                                                            | Passed     |
| A real model on the live site       | `check:assistant -- <live> --live`, `check:journeys --site <live> --live`                                     | Needs the owner's key (`.env.local`)                                                                                                  | Not tested |

The test model is the scripted mock router on `127.0.0.1`, so these runs prove the site, the
runtime, the actions and the network, not a model's judgement. The last real-model run was T12
(OpenRouter `gpt-4o-mini`, 50/50, local build).

Locally, after the script changes: `npm test` 79/79, `check:journeys` 74/74, `check:security`
63/63, `check:partner` 42/42, `check:state` 23/23, `check:public` 65/65, lint and format clean.

### Problems found and fixed during validation

| ID     | Severity | Problem                                                                                   | Fix                                                                            |
| ------ | -------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| DEP-01 | Low      | Cloudflare's default `Access-Control-Allow-Origin: *` on every file                       | `_headers` detaches it site-wide (`4bd51f1`); `check:public` failed without it |
| DEP-02 | Test     | `check:state` framed `/about` as "another tab"; the live headers forbid framing any page  | It frames `/bridge/agent-manifest.json`, a same-origin frameable document      |
| DEP-03 | Test     | Mock-router suites were blocked by Chrome's Local Network Access on a public https origin | `page.allowLocalNetwork(base)` grants it for non-local bases only              |
| DEP-04 | Test     | `check:partner` crashed when Chrome reported request headers before the request           | Entries without a host are tolerated                                           |
| DEP-05 | Test     | `check:public` treated the host's `.html` redirect as a failure                           | It follows only a same-origin redirect to the same path without `.html`        |

## 7. Not tested

| What                                | Why                           | Who can do it                                                                                |
| ----------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------- |
| A real model on the live site       | No key in this session        | Owner: put a key in the git-ignored `.env.local`, run the `--live` commands, delete the file |
| Firefox, Safari, a real phone       | The scripts drive Chrome only | Owner, by hand                                                                               |
| Other networks in Somalia           | One network tested            | Owner or testers on other providers                                                          |
| QA-07: two daad.de source addresses | Unreachable from this network | Owner, from another network                                                                  |
| Screen reader                       | Needs a person                | Owner, with NVDA                                                                             |

## 8. Operating the deployment

- **Update:** push to `main`. Cloudflare builds and publishes; a failed build leaves the last
  good version online.
- **Roll back:** Cloudflare dashboard → the project → Deployments → an earlier deployment →
  Rollback. Or revert the commit and push.
- **Re-test the live site:**

  ```bash
  B=https://somali-opportunity-network.pages.dev
  npm run build
  npm run check:public -- $B
  node ../agentic-web-reference/skills/agentify-website/scripts/check_partner.mjs $B/somali_opportunity_network
  npm run check:routes -- $B ; npm run check:pages -- $B ; npm run check:state -- $B
  npm run check:actions -- $B ; npm run check:assistant -- $B ; npm run check:a11y -- $B/
  node scripts/check-journeys.mjs --site $B
  node scripts/check-security.mjs --site $B
  node scripts/check-partner-live.mjs --site $B
  ```

  Run them one at a time on a computer with little free memory.

- **Account safety:** the Cloudflare account and the GitHub connection belong to the owner. The
  Cloudflare GitHub app should have access to this repository only (GitHub → Settings →
  Applications → Cloudflare Workers and Pages → Repository access). Turn on two-factor
  authentication on both accounts.
