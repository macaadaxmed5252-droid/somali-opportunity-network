# QA report (T14)

Date: 2026-12-14. Tested: the working tree committed as "T14", Node v25.2.1, Windows 11, Chrome
158.0.8127.108, Edge 159.0.4402.55. How each suite works: `docs/TESTING.md`.

## 1. Result

**Ready for the deployment task, with one open data check.** Every quality requirement of T14
passes. One of the 34 suites fails: two source addresses of one record, both on daad.de, could
not be reached from this computer (QA-07). A real model was not run in T14.

| Run                               | Suites passed | Failed | Not run |
| --------------------------------- | ------------- | ------ | ------- |
| `npm run qa` in Chrome            | 33            | 1      | 0       |
| `npm run qa -- --browser` in Edge | 20            | 0      | 0       |

## 2. Quality requirements

| Requirement                                   | Evidence                                                                                                                                 | Status                  |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| No critical console errors                    | `check:journeys`: no error, warning or failed request outside the faults caused on purpose                                               | Passed                  |
| No broken internal links                      | `check:journeys`: 44 addresses followed from the home page                                                                               | Passed                  |
| No fabricated information                     | Answers and all 12 detail pages compared with the data file; page claims tested (QA-01 to QA-03 were fixed). Scripted model only: see §5 | Passed (scripted model) |
| No unhandled promise rejections               | `check:journeys`: none in the whole run, faults included                                                                                 | Passed                  |
| No major accessibility blockers               | axe WCAG 2.2 A and AA: 9 page addresses and 6 assistant and error states, no violation (QA-04 was fixed)                                 | Passed                  |
| No responsive overflow                        | 19 addresses at 7 widths, 320 to 1920 px; dialog and long answer at 320 px                                                               | Passed                  |
| No unresolved critical or high security issue | `check:security` 63/63, `check:security-static` 40/40, `npm audit` 0                                                                     | Passed                  |

## 3. User journeys

| Journey                                     | Result                                                                                                            | Status |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------ |
| Free Python courses accessible from Somalia | CS50x and freeCodeCamp. Neither provider states Somalia eligibility, and page and assistant both say so           | Passed |
| Scholarships with verified eligibility      | Chevening, Türkiye, Erasmus Mundus, DAAD EPOS, each with its evidence and source                                  | Passed |
| Compare three courses                       | CS50x, Elements of AI and MIT OpenCourseWare through `compare_opportunities` (assistant only)                     | Passed |
| Retrieve opportunity details                | 12 of 12 pages show their published facts and links                                                               | Passed |
| Save and unsave                             | Keyboard, page reload, Saved page; through the assistant both declined and approved                               | Passed |
| Ask the Concierge to research a request     | Found, and "no record" for a subject the site does not have                                                       | Passed |
| Verify Researcher delegation                | Runtime trace: concierge, then researcher; model calls C R R C; each agent is offered only its own tools          | Passed |
| Approve a peer request                      | `check:partner`: the real Opportunity Compass, 42/42                                                              | Passed |
| Reject a peer request                       | Nothing sent to the partner; the chat goes on                                                                     | Passed |
| Unavailable LLM provider                    | 503, offline, runtime missing, and recovery without a reload                                                      | Passed |
| Invalid input and missing data              | Blank, HTML and Somali messages; bad addresses and filters; damaged storage; data file 500, not JSON, wrong shape | Passed |

## 4. Findings

| ID    | Severity | Finding                                                                                                                                                                                                                          | Status                           |
| ----- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| QA-01 | Medium   | The home page said "The assistant is being built and is not connected yet". It has worked since T9                                                                                                                               | Fixed, tested                    |
| QA-02 | Medium   | "What works today" listed the assistant, the website actions and partner help as "Not connected yet", and `check:pages` required that wording                                                                                    | Fixed, tested                    |
| QA-03 | Low      | With the assistant unavailable, the page offered to "compare" opportunities, which only the assistant can do                                                                                                                     | Fixed, tested                    |
| QA-04 | Medium   | Partner consent card: the Decline button and the host line were under the WCAG AA contrast of 4.5:1                                                                                                                              | Fixed in `assistant.css`, tested |
| QA-05 | Medium   | A second approval request straight after a declined one could be declined with no click: the last dialog's late "close" event answered it. It failed safe: nothing was saved. 20 of 60 in a test on the old build, 0 of 60 after | Fixed in `Modal.jsx`, tested     |
| QA-06 | Low      | `vercel.json` sent the obsolete `interest-cohort` policy, and Edge logged a warning on every page                                                                                                                                | Fixed, tested                    |
| QA-07 | Medium   | Both addresses of `daad-epos-development-postgraduate` could not be reached: three runs of the check, curl and a separate fetch all failed to connect. Whether DAAD is down or this network is blocked is not known              | **Open**                         |
| QA-08 | Low      | If the browser blocks or fills its storage, a save works for the visit but the page does not say it will be lost. Found by reading the code                                                                                      | Open, accepted                   |

QA-05 first looked like a random failure: `check:actions` crashed once in Edge and had passed
in the run before. It was traced, not rerun until it passed.

The tests were tested too. The old page text failed 4 component tests; removing the QA-05 fix
failed 1; three faults planted in `dist/` (a wrong eligibility status, a broken cost filter, an
unhandled rejection) failed 11 journey checks, and `check:build` named the changed files.

## 5. Not tested

| What                               | Why                                                                       | Last evidence, or who can do it                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| A real model in T14                | No key: `.env.local` was deleted after T12                                | T12: `check:partner -- --live` 50/50 on `openai/gpt-4o-mini`. The network, the actions and the data have not changed since; `site.js` has (T13) |
| Real host: HTTPS, headers, caching | Done in T15                                                               | `DEPLOYMENT.md`                                                                                                                                 |
| Screen reader used by a person     | Needs a person                                                            | Owner, with NVDA                                                                                                                                |
| Firefox and Safari                 | The scripts drive Chrome and Edge only                                    | Owner, by hand                                                                                                                                  |
| 3 official linking tests           | Skipped by the suite: an example site is missing from the reference clone | See `COMPLIANCE_AUDIT.md`                                                                                                                       |

## 6. Release readiness checklist

- [x] Fresh production build, `check:build` 15/15
- [x] Lint, format, layers and design tokens clean
- [x] Unit 79/79, component 68/68
- [x] Official runtime unchanged; official suites pass on it (147, and 60 with 3 skipped)
- [x] Website actions 24/24, shared state 23/23, routes 22/22, pages 67/67, assistant 40/40
- [x] Agent network files up to date; delegation verified in the runtime trace
- [x] Peer interoperability: public files 64/64, as callee 35/35, real partner 42/42
- [x] Security 63/63 and 40/40; no critical or high finding
- [x] Accessibility and responsive checks pass in Chrome and Edge
- [x] All user journeys pass in Chrome and Edge, 74/74
- [x] Dataset rules pass for all 12 records
- [ ] **QA-07**: open both DAAD addresses from another network. If they are gone, correct or remove the record
- [ ] One run with a real model: `check:journeys -- --live` (needs the owner's key)
- [ ] Screen-reader pass by a person (recommended)
- [x] After deployment: real headers and HTTPS, `check:public` and `check_partner.mjs` on the https address (T15, `DEPLOYMENT.md`)

The two items to close before public release are QA-07 and the real-model run. Neither stops
work on a deployment.

## 7. Commands and outputs

Chrome, `npm run qa`, started 2026-12-14T18:08:20Z:

| Layer                              | Command                                                                            | Result | Output                                                                          | Time  |
| ---------------------------------- | ---------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------- | ----- |
| 12 Production build                | `npm run build`                                                                    | Passed | ✓ built in 2.96s                                                                | 8 s   |
| 12 Production build                | `npm run check:build`                                                              | Passed | OK: all 15 checks passed                                                        | 2 s   |
| Static analysis                    | `npm run lint`                                                                     | Passed | no output                                                                       | 14 s  |
| Static analysis                    | `npm run format:check`                                                             | Passed | All matched files use Prettier code style!                                      | 10 s  |
| Static analysis                    | `npm run check:imports`                                                            | Passed | OK: 61 files, 133 internal imports, layer rules respected, no circular imports. | 3 s   |
| Static analysis                    | `npm run check:tokens`                                                             | Passed | OK: 52 colour tokens; src/ uses tokens only; built CSS has no default palette.  | 2 s   |
| 1 Unit                             | `npm run test`                                                                     | Passed | tests 79, pass 79, fail 0                                                       | 5 s   |
| 2 Component                        | `npm run test:components`                                                          | Passed | Tests 68 passed (68)                                                            | 19 s  |
| 5 Data validation                  | `npm run validate:data`                                                            | Passed | OK: the dataset passes validation.                                              | 2 s   |
| 5 Data validation                  | `npm run validate:data -- --online`                                                | Failed | FAILED: 0 rule problem(s), 2 unreachable URL(s).                                | 70 s  |
| 6 Agent network                    | `npm run check:network`                                                            | Passed | OK: these files are up to date:                                                 | 2 s   |
| 7 Browser runtime                  | `npm run verify:runtime`                                                           | Passed | OK: public/runtime is byte-identical to the pinned upstream runtime.            | 7 s   |
| 7 Browser runtime                  | `npm run test:official`                                                            | Passed | tests 147, pass 147, fail 0, tests 63, pass 60, fail 0                          | 21 s  |
| 3 Integration                      | `npm run check:routes -- http://localhost:4173`                                    | Passed | OK: all 22 checks passed                                                        | 10 s  |
| 3 Integration                      | `npm run check:state -- http://localhost:4173`                                     | Passed | OK: all 23 checks passed                                                        | 5 s   |
| 4 Website actions                  | `npm run check:actions -- http://localhost:4173`                                   | Passed | OK: all 24 checks passed                                                        | 12 s  |
| 11 Responsive UI                   | `npm run check:pages -- http://localhost:4173`                                     | Passed | OK: all 67 checks passed                                                        | 26 s  |
| 7 Browser runtime                  | `npm run check:assistant -- http://localhost:4173`                                 | Passed | OK: all 40 checks passed                                                        | 13 s  |
| 10 Accessibility                   | `npm run check:contrast`                                                           | Passed | OK: all 49 pairs pass                                                           | 2 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/`                                     | Passed | OK: no accessibility problems found by these checks.                            | 9 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/opportunities`                        | Passed | OK: no accessibility problems found by these checks.                            | 8 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/opportunities/harvard-cs50x`          | Passed | OK: no accessibility problems found by these checks.                            | 6 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/opportunities/chevening-scholarships` | Passed | OK: no accessibility problems found by these checks.                            | 6 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/assistant`                            | Passed | OK: no accessibility problems found by these checks.                            | 7 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/saved`                                | Passed | OK: no accessibility problems found by these checks.                            | 6 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/how-it-works`                         | Passed | OK: no accessibility problems found by these checks.                            | 6 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/about`                                | Passed | OK: no accessibility problems found by these checks.                            | 6 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/no-such-page`                         | Passed | OK: no accessibility problems found by these checks.                            | 6 s   |
| 8 Peer interoperability            | `npm run check:public -- http://127.0.0.1:8090`                                    | Passed | OK: all 64 checks passed                                                        | 2 s   |
| 8 Peer interoperability            | `npm run check:peer`                                                               | Passed | OK: all 35 checks passed                                                        | 13 s  |
| 8 Peer interoperability            | `npm run check:partner`                                                            | Passed | OK: all 42 checks passed                                                        | 23 s  |
| 9 Security regression              | `npm run check:security-static`                                                    | Passed | OK: all 40 checks passed                                                        | 10 s  |
| 9 Security regression              | `npm run check:security`                                                           | Passed | OK: all 63 checks passed                                                        | 167 s |
| User journeys (3, 4, 6, 7, 10, 11) | `npm run check:journeys`                                                           | Passed | OK: all 74 checks passed                                                        | 98 s  |

Edge, `npm run qa -- --browser`, started 2026-12-14T18:18:27Z:

| Layer                              | Command                                                                            | Result | Output                                                 | Time  |
| ---------------------------------- | ---------------------------------------------------------------------------------- | ------ | ------------------------------------------------------ | ----- |
| 12 Production build                | `npm run build`                                                                    | Passed | ✓ built in 2.84s                                       | 6 s   |
| 7 Browser runtime                  | `npm run test:official`                                                            | Passed | tests 147, pass 147, fail 0, tests 63, pass 60, fail 0 | 19 s  |
| 3 Integration                      | `npm run check:routes -- http://localhost:4173`                                    | Passed | OK: all 22 checks passed                               | 11 s  |
| 3 Integration                      | `npm run check:state -- http://localhost:4173`                                     | Passed | OK: all 23 checks passed                               | 6 s   |
| 4 Website actions                  | `npm run check:actions -- http://localhost:4173`                                   | Passed | OK: all 24 checks passed                               | 12 s  |
| 11 Responsive UI                   | `npm run check:pages -- http://localhost:4173`                                     | Passed | OK: all 67 checks passed                               | 31 s  |
| 7 Browser runtime                  | `npm run check:assistant -- http://localhost:4173`                                 | Passed | OK: all 40 checks passed                               | 15 s  |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/`                                     | Passed | OK: no accessibility problems found by these checks.   | 8 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/opportunities`                        | Passed | OK: no accessibility problems found by these checks.   | 9 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/opportunities/harvard-cs50x`          | Passed | OK: no accessibility problems found by these checks.   | 7 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/opportunities/chevening-scholarships` | Passed | OK: no accessibility problems found by these checks.   | 7 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/assistant`                            | Passed | OK: no accessibility problems found by these checks.   | 9 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/saved`                                | Passed | OK: no accessibility problems found by these checks.   | 8 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/how-it-works`                         | Passed | OK: no accessibility problems found by these checks.   | 7 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/about`                                | Passed | OK: no accessibility problems found by these checks.   | 6 s   |
| 10 Accessibility                   | `npm run check:a11y -- http://localhost:4173/no-such-page`                         | Passed | OK: no accessibility problems found by these checks.   | 3 s   |
| 8 Peer interoperability            | `npm run check:peer`                                                               | Passed | OK: all 35 checks passed                               | 13 s  |
| 8 Peer interoperability            | `npm run check:partner`                                                            | Passed | OK: all 42 checks passed                               | 20 s  |
| 9 Security regression              | `npm run check:security`                                                           | Passed | OK: all 63 checks passed                               | 165 s |
| User journeys (3, 4, 6, 7, 10, 11) | `npm run check:journeys`                                                           | Passed | OK: all 74 checks passed                               | 118 s |

The failed suite:

```text
$ npm run validate:data -- --online
Checked 12 records as of 2026-12-14 (stale after 180 days).
Requesting 40 URLs...
  FAIL UND_ERR_CONNECT_TIMEOUT  https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?status=&origin=&subjectGrps=&daad=&intention=&q=development&page=1&detail=50076777
  FAIL UND_ERR_CONNECT_TIMEOUT  https://static.daad.de/media/daad_de/pdfs_nicht_barrierefrei/in-deutschland-studieren-forschen-lehren/dac_laenderliste_epos.pdf
FAILED: 0 rule problem(s), 2 unreachable URL(s).
```

(The 38 addresses that answered are left out here.)
