# Testing (T14)

How the project is tested, what each layer proves, and what it cannot prove. Results are in
`docs/QA_REPORT.md`.

## 1. One command

```bash
npm install
npm run qa                      # every suite, on a fresh production build
npm run qa -- --offline         # without the suites that need the internet
npm run qa -- --only journeys   # the build, then the suites whose command has this word
npm run qa -- --browser         # only the browser suites (set CHROME_PATH for Edge)
```

`npm run qa` (`scripts/qa.mjs`) builds, starts the servers the suites need, runs the suites one
after the other and stops the servers. It exits 1 if any suite fails. The full output of each
suite goes to `qa-output/<suite>.log`, and the table to `qa-output/summary.md` (both ignored by
git). A suite that is left out is listed as "Not run", never as passed.

Do not edit files while it runs: the format check and the build check look at the working files.

It needs Node 22.22 or newer, Chrome or Edge, the reference clone `../agentic-web-reference/`,
and free ports 4173, 8090, 8097 and 8098. About 10 minutes.

## 2. Layers

| #   | Layer                  | Command                                                 | What is real, what is replaced                                                                                                                                                                                                                                                                                                                                          |
| --- | ---------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Unit                   | `npm test`                                              | Store, query, schema, actions and security functions in Node                                                                                                                                                                                                                                                                                                            |
| 2   | Component              | `npm run test:components`                               | React components and pages in jsdom, with the real store and approval module; file loading is replaced                                                                                                                                                                                                                                                                  |
| 3   | Integration            | `check:routes`, `check:state`                           | Built site in a browser: router, shared store, the runtime's own action loader                                                                                                                                                                                                                                                                                          |
| 4   | Website actions        | `check:actions`                                         | The runtime's manifest loader, tool table and dispatcher, and the page's approval dialog                                                                                                                                                                                                                                                                                |
| 5   | Data validation        | `validate:data`, `validate:data -- --online`            | The published records: schema, dates, freshness; `--online` requests every source address                                                                                                                                                                                                                                                                               |
| 6   | Agent delegation       | `npm test`, `check:network`, `check:journeys` §6–7      | The official runner and network build; the model is scripted                                                                                                                                                                                                                                                                                                            |
| 7   | Browser runtime        | `verify:runtime`, `test:official`, `check:assistant`    | Byte-identical official runtime; the official test suites on our copy; a local router that shows provider faults                                                                                                                                                                                                                                                        |
| 8   | Peer interoperability  | `check:public`, `check:peer`, `check:partner`           | `check:partner` calls the real Opportunity Compass over the internet; the model is the official MockRouter                                                                                                                                                                                                                                                              |
| 9   | Security regression    | `check:security`, `check:security-static`               | Attacks on the built site with `vercel.json` headers; secrets in all git history; npm audit                                                                                                                                                                                                                                                                             |
| 10  | Accessibility          | `check:contrast`, `check:a11y`, axe in `check:journeys` | axe-core WCAG 2.2 A and AA on every page and on the assistant's answer, dialog, consent card and error states                                                                                                                                                                                                                                                           |
| 11  | Responsive UI          | `check:pages`, `check:journeys`                         | Every page at 320, 360, 390, 768, 1024, 1280 and 1920 px; the dialog and a long answer at 320 px                                                                                                                                                                                                                                                                        |
| 12  | Production build       | `npm run build`, `check:build`                          | `dist/`: complete, production mode, no source map or test code, size limits, public files unchanged                                                                                                                                                                                                                                                                     |
| 13  | Official Stage 1 check | `check:conformance`                                     | The challenge's own `conformance/check_site.mjs` on the live `/assistant` page (or any URL given), as judges run it; `--scripted-only` skips the real model request. `.github/workflows/conformance.yml` runs it three times on the live site from GitHub's network after each deploy and daily: from the owner's network a cold load can exceed the check's 15 seconds |

Also run: `lint`, `format:check`, `check:imports`, `check:tokens`.

Size limits in `check:build`: first JavaScript 130 kB gzip, first CSS 25 kB gzip.

## 3. User journeys

`npm run check:journeys` follows a visitor from start to end on `dist/`, served with the
headers of `vercel.json`.

| Journey from the T14 brief          | Section         | Page | Assistant |
| ----------------------------------- | --------------- | ---- | --------- |
| Free Python courses, from Somalia   | 1               | yes  | yes       |
| Scholarships, verified eligibility  | 2               | yes  | yes       |
| Compare three courses               | 3               | no   | yes       |
| Opportunity details                 | 4               | yes  | yes       |
| Save and unsave                     | 5               | yes  | save only |
| Ask the Concierge to research       | 6 and 7         | —    | yes       |
| Verify delegation to the Researcher | 6 and 7         | —    | yes       |
| Reject a peer request               | 8               | —    | yes       |
| Approve a peer request              | `check:partner` | —    | yes       |
| Unavailable LLM provider            | 9               | yes  | yes       |
| Invalid input and missing data      | 10              | yes  | yes       |

Comparing exists only in the assistant, and unsaving only on the pages.

Rules that keep the suite honest:

- Expected results are worked out from `public/data/opportunities.json` in the script itself,
  not with the site's own search code.
- Every link in an answer must be an address the site published, and every listed record must
  agree with the data file in title, Somalia status and official link.
- Exceptions and unhandled promise rejections are recorded for the whole run, with no
  exceptions. Console errors and failed requests are left out only while a journey breaks
  something on purpose, and for two optional files the test router does not have.

## 4. The scripted model, and a real one

The model in these suites is scripted (`scripts/lib/mock-router.mjs`), so that a run gives the
same result each time and costs nothing. That proves delegation, tools, permissions, approval
and error handling. It does **not** prove that a real model chooses well or writes truthfully.
For that, put a key in the git-ignored `.env.local` (`LLM_API_KEY`, and optionally
`LLM_BASE_URL` and `LLM_MODEL`) and run:

```bash
npm run build
npm run check:journeys -- --live
npm run check:partner -- --live
```

Delete `.env.local` afterwards. The key is never printed.

## 5. Not covered by automation

- A screen reader used by a person (NVDA, VoiceOver). axe and the accessibility tree are checked.
- Safari and Firefox. The scripts drive Chrome and Edge, which share one engine.
- The real host: tested after deployment with `--site https://…` or the live address (T15, `DEPLOYMENT.md` §8). Locally `scripts/lib/vercel-static.mjs` stands in for it.
- Whether a provider has changed a fact on its page. `--online` checks only that the page answers.

## 6. Adding a test

- A rule or a calculation: `tests/*.test.mjs`.
- What a component shows or calls: `tests/components/`. Any React `console.error` fails the test.
- Something a visitor does across pages: `scripts/check-journeys.mjs`.
- Then make sure the new test fails without the change it protects.
