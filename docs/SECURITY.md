# Security

This document covers how the Somali Opportunity Network protects its visitors, and how to
check it. The threat model is in `THREAT_MODEL.md`; the tests and findings are in
`SECURITY_TEST_RESULTS.md`.

## 1. Security design in brief

- **The assistant has no server.** The site's pages and data are static files, and the
  assistant runs in the visitor's browser on the official agentify-website runtime, with the
  visitor's own AI key (BYOK). The key goes only to the AI provider the visitor chose, never to
  this site's server.
- **Accounts are optional and separate.** Since 19 December 2026 a visitor may sign in with
  Google to keep their saved list, plan and readiness profile on several devices. That adds a
  small server part (`functions/api`, `server/accounts.js`), a Cloudflare D1 database and one
  server-side secret, the Google client secret, which is stored only in the host's settings.
  The assistant and its agents cannot read the account. Controls: `ACCOUNTS.md`, "Security".
- **The model is not trusted.** Every control assumes that injected text may have taken the
  model over. The model can only ask; the page and the runtime decide.
- **Nothing leaves without the visitor.** The one write needs the page's approval dialog. The
  one partner needs a consent card that shows the exact text first.

## 2. Required controls (T13)

| #   | Control                                | Implementation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Evidence                                    |
| --- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| 1   | Strict input validation                | Every action has a closed JSON Schema (ids are an enum of real ids, lengths capped); the runtime refuses unsafe keys and over 64 KB; the store checks again; URL parameters are allow-listed; the data file and the saved list are re-validated when read                                                                                                                                                                                                                                                                                                                       | fuzz tests, `check:security`                |
| 2   | Output handling and escaping           | React renders text, never HTML. Chat and CRUSE output go through the runtime's sanitizer and the `agentify-website` Trusted Types policy                                                                                                                                                                                                                                                                                                                                                                                                                                        | `check:security` (hostile model and router) |
| 3   | Least-privilege action permissions     | Concierge: the researcher, `get_partner_sites` (read), `save_opportunity` (write, approved), the partner. Researcher: four reads. Partners: none of this site's actions. The bridge shares nothing                                                                                                                                                                                                                                                                                                                                                                              | unit tests, `check:security`                |
| 4   | Explicit external network consent      | The runtime's consent card names the partner, its host and the request before any contact; Decline sends nothing; `peer_policy` is `closed` with one https origin                                                                                                                                                                                                                                                                                                                                                                                                               | `check:partner`, `check:security`           |
| 5   | Private-context isolation              | A partner gets only the request: no history, no `sly_data`, no saved list                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `check:partner`                             |
| 6   | API credential protection              | The key stays in this browser and goes only in `Authorization` to the chosen router. A link cannot set the key, router or model. Only this site's own scripts run. The key is hidden in error text and the trace (`core/redact.js`). Delete setup removes it                                                                                                                                                                                                                                                                                                                    | `check:security`, `check:assistant`         |
| 7   | No key transmission to peers           | Partner agents run here on the visitor's router; the partner's origin serves static files only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `check:partner` (also with a real model)    |
| 8   | Safe URL handling                      | Data links: https on public host names, no credentials, no IPs or local names. External links open with `rel="noopener noreferrer"`. No redirect parameters                                                                                                                                                                                                                                                                                                                                                                                                                     | fuzz tests, `check:security`                |
| 9   | Execution timeouts and resource limits | New attempts when an AI model is busy or silent: at most 6 and 20 s of waiting per question, same provider and key only (`core/model-retry.js`). Runtime: 12 steps per agent, 24 agent calls, 4 partner calls (1 per partner), a 90-second deadline, 64 KB per action call; save approval times out after 120 s; Stop at any time. Page (`site.js`): a turn is stopped after 2 minutes; each partner request ends at 15 s or on Stop (`core/network-guard.js`); Stop covers every model client, the partner's too; a message is cut to 2,000 characters; a 100-character search | `check:assistant`, `check:security`         |
| 10  | User confirmation for writes           | `save_opportunity` opens the page's own dialog. Only "Save it" writes; Escape, × and "Don't save" decline                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `check:actions`, `check:security`           |
| 11  | Safe error messages                    | Errors are shown as text. Provider errors are summarised ("did not accept the key"), with the key and key-shaped text hidden. An answer the runtime leaves empty at the step limit is explained                                                                                                                                                                                                                                                                                                                                                                                 | `check:security`, `check:assistant`         |
| 12  | Dependency review                      | 7 runtime dependencies (MIT, ISC, OFL-1.1), lockfile with sha512 from the npm registry, `npm audit` 0, official runtime byte-identical to upstream                                                                                                                                                                                                                                                                                                                                                                                                                              | `check:security-static`, `verify:runtime`   |
| 13  | Security headers and CSP               | Page CSP (meta): `script-src 'self'`, Trusted Types, `object-src 'none'`, `frame-src` only this site and the partner. `vercel.json`: `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, HSTS, CORP `same-origin` (`cross-origin` on the agent files), `X-Permitted-Cross-Domain-Policies: none`                                                                                                                                                                                                                     | `check:public`, `check:security`            |
| 14  | Appropriate CORS                       | `Access-Control-Allow-Origin: *` only on the public agent files, never with credentials. Pages, data and scripts have none                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `check:public`, `check:security`            |
| 15  | Secure storage decisions               | Key: the runtime's BYOK store (`localStorage` + this tab's `sessionStorage`; a cookie only on loopback). Saved list: `localStorage`, ids only, validated on read. Nothing else is stored                                                                                                                                                                                                                                                                                                                                                                                        | `check:security`, `STATE_MANAGEMENT.md`     |
| 16  | Logging without sensitive data         | No analytics. This site's code logs one line, a startup failure, without chat or key. The runtime trace stays in page memory                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `check:security-static`, `check:security`   |

## 3. Running the security checks

```shell
npm run build
npm run check:security-static   # sinks, secrets in all history, supply chain, npm audit
npm test                        # includes tests/security.test.mjs (fuzz)
npm run check:security          # browser attacks, headers, clickjacking (Chrome; CHROME_PATH for Edge)
```

Set `SON_PRIVATE_TERMS` (comma-separated, never committed) to also scan for personal details.
`check:partner`, `check:peer` and `check:public` cover the cross-origin side.

### No-key demo (2026-12-29)

`/api/demo/v1` is a public, stateless script (`server/demo-model.js`). A visitor's key must never
reach it: the runtime sends none, `site.js` blocks a request that carries one, and the endpoint reads
no credentials. Bodies over 600,000 characters are refused, questions are cut to 2,000 characters,
bad input gets a 4xx answer, and it can call only the tools the runtime offered. Tests:
`tests/demoModel.test.mjs`, `check:assistant`.

## 4. Rules for contributors

- Never commit a key, `.env.local` or personal details. Keys are typed into a git-ignored
  `.env.local` with PowerShell `Read-Host -AsSecureString`, never in chat, and deleted after use.
- Add no third-party script, CDN, analytics or font host. The key's safety depends on it.
- A new website action needs a closed schema and an output schema. A write needs the approval
  dialog. A read must not change anything.
- A new partner needs the official `check_partner.mjs`, an entry in `public/core/partner-sites.js`
  and `allowed_peers`, and a rerun of `check:partner` and `check:security`.
- Do not edit `public/runtime/`. Report runtime issues upstream.

## 5. Reporting a problem

Open a GitHub issue without exploit details or keys, and ask for a private contact. Known
open items are in `SECURITY_TEST_RESULTS.md` §2.
