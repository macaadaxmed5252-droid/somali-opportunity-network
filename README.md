# Somali Opportunity Network

**Discover Opportunities. Connect Agents. Unlock Potential.**

An open agentic website that helps Somali students, graduates and young developers find verified
education opportunities: scholarships, free courses, technology programs and programming
resources. It publishes an agent network that runs in the visitor's browser on the official
[Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) runtime.

> **Live: https://somali-opportunity-network.pages.dev/** (Cloudflare Pages, T15). Tasks T1 to T15 are done: the website, the
> verified dataset, the website actions, the two-agent network, the partner site, the security
> review, end-to-end testing and the production deployment ([`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)). See [`docs/PROJECT_PROGRESS.md`](docs/PROJECT_PROGRESS.md) and
> the release checklist in [`docs/QA_REPORT.md`](docs/QA_REPORT.md).

## For judges

- **Try it:** https://somali-opportunity-network.pages.dev/assistant (the assistant page; the
  rest of the site works without AI). Open **⚙ AI model settings**, then paste your own key
  or use **Connect with Otari**. The key stays in your browser.
- **Somali or English:** the **SO / EN** button in the header (or `?lang=so`) switches the
  whole interface. The agents answer in the visitor's language. Opportunity records keep the
  providers' own English wording.
- **Official Stage 1 check:** `npm run check:conformance` runs the challenge's
  `conformance/check_site.mjs` on that page. Give it the `/assistant` URL: the home page has
  no chat. Results: [`docs/COMPLIANCE_AUDIT.md`](docs/COMPLIANCE_AUDIT.md) §18.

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

The project has no server-side secrets. A visitor's LLM key is entered in the runtime's
"AI model settings" panel and stays in that visitor's browser. See `.env.example`.

## License

Apache License 2.0, see [`LICENSE`](LICENSE). Third-party notices: [`NOTICE`](NOTICE). The
runtime in `public/runtime/` is Apache-2.0 (`public/runtime/LICENSE.txt`).
