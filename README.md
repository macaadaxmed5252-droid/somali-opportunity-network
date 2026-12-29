# Somali Opportunity Network

**Discover Opportunities. Connect Agents. Unlock Potential.**

**Live: https://somali-opportunity-network.pages.dev/assistant**

A Somali student who wants to study has to search dozens of English pages, and most never say
whether applicants from Somalia are accepted, or whether the "scholarship" is really a loan.
This open agentic website answers that. Ask in Somali or English; two agents search records that
were checked by hand on the provider's own pages, and every answer shows the evidence, the
deadline, the date it was checked and the official link.

![Home page: search, categories and a verified record that names Somalia](docs/screenshots/home.png)

| Ask the assistant                                                         | See the evidence                                                   | Plan the application                                    |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------- |
| ![Assistant page with a recorded example](docs/screenshots/assistant.png) | ![A record with its Somalia evidence](docs/screenshots/record.png) | ![Saved plan with deadlines](docs/screenshots/plan.png) |

## For judges

- **Try it:** open the [assistant page](https://somali-opportunity-network.pages.dev/assistant),
  then **⚙ AI model settings** and paste your own key, or use **Connect with Otari** (US or EU)
  or **OpenRouter**. The key stays in your browser and goes only to that provider.
- **No key? Ask anyway.** Without a key the chat runs in **demo mode**: a script on this site
  stands in for the AI model, behind the router address in the manifest. The same two agents still
  run in your browser and read the same verified records. The page says clearly that it is a
  script, not an AI model. It understands common questions; for your own words, use a key. There is
  also a **recorded example** of a real AI run. Your key is never sent to this site.
- **Five questions to try:**
  1. I finished secondary school in Mogadishu. What can I apply for now, is any of it a loan, and what should I prepare?
  2. Fully funded master's scholarships open to Somalia
  3. Koorsooyin Python ah oo bilaash ah (free Python courses, asked in Somali)
  4. Compare three free courses for me
  5. Can Opportunity Compass find a master's place in cyber security? (asks a partner site, after your consent; needs a key)
- **Somali or English:** the **SO / EN** button switches the whole interface. The agents answer in
  the language of your question. Records keep the providers' own English wording.
- **Official Stage 1 check:** `npm run check:conformance` runs the challenge's
  `conformance/check_site.mjs`. Give it the `/assistant` URL: the home page has no chat. It also
  runs on the live site [after every push and daily](.github/workflows/conformance.yml).

## What the site does

| Feature                                                                                            | Needs an AI key?                                            |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Search and filter 27 verified records, in English or with common Somali words                      | No                                                          |
| For each record: does the source name Somalia, accept all countries, or not say? With the quote    | No                                                          |
| "Ma u qalantaa?" readiness check: your profile against the published requirements, in your browser | No                                                          |
| Application plan: saved records, documents to prepare, deadlines and a calendar file               | No                                                          |
| Two-agent assistant that searches, compares, checks readiness and saves with your approval         | No for common questions (demo mode); yes for your own words |
| Research calls and master's places from a partner site, after you approve the exact text           | Yes, yours                                                  |

## How it works

```mermaid
flowchart LR
  V[Visitor] -->|question| C[Opportunity Concierge]
  C -->|request| R[Opportunity Researcher]
  R -->|6 read actions, no writes| D[(27 verified records)]
  C -->|save, only after approval| S[Saved list]
  C -->|only after consent| P[Opportunity Compass, another team's site]
  O[Other agentic sites] -->|4 shared reads| D
```

The network runs in the visitor's browser on the official
[Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) runtime, copied unchanged.
More: [agent network](docs/AGENT_NETWORK.md), [website actions](docs/WEBSITE_ACTIONS.md),
[data and sources](docs/DATA_SOURCES.md), [security](docs/SECURITY.md),
[progress and test evidence](docs/PROJECT_PROGRESS.md).

## Requirements

- Node.js 22.22 or newer (React Router 8 requires it; the official scripts need 22+)
- npm
- For the official build/serve/check scripts: a clone of `agentic-web` next to this folder
  (`../agentic-web-reference/`)

## Commands

```bash
npm install            # install dependencies
npm run dev            # dev server on http://localhost:5173
npm run build          # production build into dist/
npm run lint           # ESLint
npm run format:check   # Prettier check
npm run verify:runtime # check public/runtime/ is byte-identical to the pinned upstream runtime
npm run check:contrast # WCAG contrast of every design-token pair
npm run check:tokens   # UI code uses design tokens only
npm run check:imports  # layer boundaries and circular imports
npm run check:i18n     # every text the page shows has Somali (src/lib/locales/so.js)
npm test               # unit tests (data schema and live dataset, shared store, query logic)
npm run validate:data  # release check of public/data/opportunities.json (add -- --online to request every URL)

npm run test:components # React components and pages in jsdom
npm run qa             # every check on a fresh production build (see docs/TESTING.md)
npm run check:journeys # visitor journeys from start to end, after npm run build
npm run check:conformance # the challenge's official Stage 1 check on the live /assistant page

# single browser checks against a served build with a history fallback
npx vite preview --port 4173 --strictPort
npm run check:routes -- http://localhost:4173
npm run check:pages -- http://localhost:4173
npm run check:state -- http://localhost:4173
npm run check:actions -- http://localhost:4173
npm run check:a11y -- http://localhost:4173/opportunities

# serve the production build with the official static server
node ../agentic-web-reference/skills/agentify-website/scripts/serve_site.mjs dist --port 8090
```

## Project layout (current)

| Path                         | Purpose                                                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `src/`                       | React app (bundled by Vite)                                                                                      |
| `src/lib/publicModule.js`    | Loads modules from `public/` with the browser's native `import()`                                                |
| `public/runtime/`            | Official browser runtime, **copied unchanged** (see `runtime.lock.json`)                                         |
| `public/core/`               | Shared store, one instance for React and the agent actions                                                       |
| `scripts/verify-runtime.mjs` | Runtime integrity check                                                                                          |
| `src/styles/tokens.css`      | Design tokens (see `docs/DESIGN_SYSTEM.md`)                                                                      |
| `src/components/ui/`         | Design-system primitives                                                                                         |
| `src/app/router.jsx`         | All routes (see `docs/FILE_STRUCTURE.md`)                                                                        |
| `docs/`                      | Overview, architecture, design system, agent network, security, testing (`TESTING.md`, `QA_REPORT.md`), progress |
| `public/_headers`            | Production headers (Cloudflare Pages); `vercel.json` holds the same for the local test servers                   |

## Privacy and keys

A visitor's LLM key is entered in the runtime's "AI model settings" panel, stays in that visitor's
browser and is sent only to the AI provider they chose, never to this site's server.

Signing in with Google is optional. It adds one server function, a Cloudflare D1 database and one
secret (the Google client secret), kept only in the host's settings: [`docs/ACCOUNTS.md`](docs/ACCOUNTS.md).
No secret is in this repository; see [`.env.example`](.env.example).

## License

Apache License 2.0, see [`LICENSE`](LICENSE). Third-party notices: [`NOTICE`](NOTICE). The
runtime in `public/runtime/` is Apache-2.0 (`public/runtime/LICENSE.txt`).
