# Threat model (T13)

This threat model covers the Somali Opportunity Network as built: a static React site, the
official agentify-website runtime in the visitor's browser, a two-agent network, six website
actions, and one partner network on another origin. The controls are in `SECURITY.md`. The
tests and findings are in `SECURITY_TEST_RESULTS.md`.

## 1. System and trust boundaries

```
 Visitor's browser, origin of this site                     Other origins
 ┌──────────────────────────────────────────────┐
 │ React pages ── shared store (public/core) ── │── GET own static files ──▶ this site's host (static)
 │      ▲               ▲                       │
 │      │ approval      │ website actions (6)   │
 │ official runtime: concierge ─▶ researcher    │── chat requests + key ──▶ visitor's chosen AI router
 │      │  (B3)                                 │
 │      └─ consent card ─▶ partner network runs │── GET public files ─────▶ opportunity-compass.github.io
 │         here, on the visitor's router  (B4)  │   bridge frame (its origin) runs its one read
 └──────────────────────────────────────────────┘
 Other sites may load THIS network the same way: they get its public files only (B5).
```

| Boundary                   | What crosses it                                                                | What is trusted                                                     |
| -------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| B1 Static host → browser   | HTML, JavaScript, the data file, agent files                                   | The deployed files (supply chain: §3 T12–T13)                       |
| B2 Visitor → page          | Chat text, URL parameters, clicks, approvals                                   | Nothing typed is trusted. Approvals are the visitor's decision      |
| B3 Model → runtime         | Tool calls, arguments, answer text                                             | **Nothing.** The model is treated as possibly taken over            |
| B4 Partner → this page     | Partner manifest, network, bridge frame, its read results, its agents' answers | Only that the origin is the one in `allowed_peers`. Content is data |
| B5 Other sites → this site | Fetches of the public agent files; frames of `/bridge/`                        | Nothing. No action is shared through the bridge                     |
| B6 Browser → AI router     | Instructions, chat, tool results, the key in `Authorization`                   | The router the visitor chose                                        |

## 2. Assets

| Asset                                    | Where it lives                                                        | Why it matters                                                |
| ---------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------- |
| A1 The visitor's AI key                  | `localStorage` (`nsweb-byok-profiles-v1`), the tab's `sessionStorage` | Spending on the visitor's account                             |
| A2 Chat content and private notes        | Page memory, the runtime trace (memory only)                          | Privacy                                                       |
| A3 The saved list                        | `localStorage` (`son:saved:v1`)                                       | Integrity of the visitor's choices                            |
| A4 Verified opportunity data             | `public/data/opportunities.json`                                      | Learners act on it: wrong links or claims can mislead or harm |
| A5 The visitor's attention and approvals | Consent cards, the save dialog                                        | Abused approvals become unauthorized actions                  |
| A6 Availability of the assistant         | The visitor's tab                                                     | A turn that never ends wastes the visitor's time and money    |
| A7 Repository and build                  | GitHub, npm packages                                                  | Compromise reaches every visitor                              |

## 3. Threats

Severity is the risk **after** the controls: Critical, High, Medium, Low, Informational. A
finding ID (SEC-nn) points to `SECURITY_TEST_RESULTS.md` §2.

| #   | Threat (from the T13 list)                                                                                                       | Asset      | Controls                                                                                                                                                                                                                                      | Test                                                   | Residual                                                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------ |
| T1  | **Malicious user** types hostile text or edits URLs and storage                                                                  | A3, A4, A6 | URL parameters allow-listed and cut to 100 characters; React escapes all text; stored saved list re-validated on read; data file re-validated on load                                                                                         | `check:security`, fuzz tests                           | Low                                                                      |
| T2  | **Prompt injection** in chat, record text or a partner reply makes the model act                                                 | A1–A5      | The model can only call the tools it is given; the researcher has only reads; the one write needs the page's own approval dialog; partners need a consent card that shows the exact text; results are marked as data, not instructions        | `check:security` (attack modes assume the model obeys) | Low. A model may still say wrong things (SEC-11)                         |
| T3  | **Malicious peer network** returns hostile instructions or HTML, tries to read the key or the chat, or calls this site's actions | A1–A3, A6  | Closed `allowed_peers` (one https origin); consent before any contact; the partner runs on the visitor's router and never gets the key; no history, no `sly_data`; a partner gets none of this site's actions; its output is rendered as text | `check:partner`, `check:peer`, `check:security`        | Low: each partner request ends at 15 s or on Stop (SEC-05, SEC-14 fixed) |
| T4  | **Untrusted opportunity data**: a wrong or hostile record                                                                        | A4         | Schema validation at build (`validate:data`) and on load; https links on public host names only; records without evidence are not shown                                                                                                       | fuzz tests, `validate:data`                            | Low                                                                      |
| T5  | **Cross-origin attacks**: framing, reading files, posting messages                                                               | A1, A5     | `frame-ancestors 'none'` and `X-Frame-Options: DENY` on pages; CORS only on the public agent files; no message listener in this site's code; the bridge shares no action                                                                      | `check:security`, `check:public`                       | Low                                                                      |
| T6  | **Credential theft**: the key leaves through script, logs, URLs, peers or errors                                                 | A1         | CSP `script-src 'self'` and Trusted Types; no third-party script; the key is sent only in `Authorization` to the chosen router; a link cannot pick the router or key; no logging of chat or keys; Delete setup                                | `check:security`, `check:assistant`, `check:partner`   | Low: key hidden in errors and the trace (SEC-07 fixed); SEC-08 by design |
| T7  | **Unauthorized website actions**                                                                                                 | A3         | Least privilege per agent; schemas closed and ids from an enum; the write opens the page's dialog, which only "Save it" approves; partners get none of this site's actions                                                                    | `check:security`, `check:actions`, fuzz tests          | Low                                                                      |
| T8  | **XSS** through model output, data, URL parameters or errors                                                                     | A1, A2     | React text rendering; the runtime's sanitizer and Trusted Types for chat and CRUSE HTML; CSP blocks inline and remote script, remote images and frames                                                                                        | `check:security` (hostile model, hostile router error) | Low                                                                      |
| T9  | **CSRF**                                                                                                                         | A3, A6     | Not applicable in the classic form: no server and no cookie-authenticated endpoint. A link cannot start a chat turn or choose the key, router or model (the runtime ignores and strips them). The only write needs an in-page approval        | `check:security` (URLs)                                | Informational                                                            |
| T10 | **Open redirect**                                                                                                                | A5         | No redirect parameter; no `location` assignment or `window.open` in this site's code; unknown paths show Not found                                                                                                                            | `check:security`, static scan                          | Informational                                                            |
| T11 | **SSRF**                                                                                                                         | —          | Not applicable: no server. In the browser, the only requests are this site's own fixed files, the visitor's router and the allow-listed partner after consent. No action takes a URL                                                          | static scan (network calls)                            | Informational                                                            |
| T12 | **Dependency compromise**                                                                                                        | A7         | Seven runtime dependencies, all permissive; lockfile v3 with sha512 hashes from the npm registry; `npm audit` clean; the official runtime is checked byte for byte against upstream                                                           | `check:security-static`, `verify:runtime`              | Low                                                                      |
| T13 | **Supply-chain risk** in build and repository                                                                                    | A7         | No install scripts except optional macOS `fsevents`; no CDN; no secrets in any commit; `.env*` ignored                                                                                                                                        | `check:security-static`                                | Low                                                                      |
| T14 | **Excessive agent permissions**                                                                                                  | A3         | Concierge: researcher, partner read, save (approved). Researcher: four reads. Partners: nothing of this site                                                                                                                                  | unit tests, `check:security`                           | Low                                                                      |
| T15 | **Data leakage** to partners, providers, logs or other sites                                                                     | A1, A2     | Only the consented request goes to the partner; the provider gets what the visitor chose to send; no analytics; one startup-error log line; Referrer-Policy                                                                                   | `check:partner`, `check:security`                      | Low                                                                      |
| T16 | **Denial of service** of the visitor's tab                                                                                       | A6         | Runtime: 12 steps per agent, 24 agent calls, 4 partner calls (1 per partner), a 90-second deadline for new work, 64 KB action data, Stop at any time; the page caps URL input                                                                 | `check:assistant`, `check:security`                    | Low: a turn is stopped after 2 minutes (SEC-05 fixed)                    |
| T17 | **Resource exhaustion** of the visitor's AI budget                                                                               | A1, A6     | Step and call limits; one partner call per message; a key with a low spending limit is recommended                                                                                                                                            | `check:assistant`                                      | Low: 2,000-character messages (SEC-09 fixed)                             |
| T18 | **Privacy violations**                                                                                                           | A2, A3     | No accounts, no server, no analytics, no cookies outside loopback; saved list stays in the browser; external sharing only after consent; personal data kept out of the repository                                                             | `check:security`, `check:security-static`              | Low: personal identifier removed from all history (SEC-04 fixed)         |

## 4. Assumptions

- The visitor's browser and its extensions are not hostile. An extension can read any page,
  and SEC-12 shows one that broke the partner bridge.
- The AI router the visitor chooses receives the key and the conversation by design (spec §4).
- Opportunity Compass is run by another team. It is trusted only for its origin. Its content is
  data.
- The static host serves the built files unchanged. The real host's headers are checked on the deployment.
