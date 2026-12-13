# Somali Opportunity Network

**Discover Opportunities. Connect Agents. Unlock Potential.**

An open agentic website that helps Somali students, graduates and young developers find verified
education opportunities: scholarships, free courses, technology programs and programming
resources. It publishes an agent network that runs in the visitor's browser on the official
[Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) runtime.

> Status: **in development**. T1 (foundation and runtime integration) and T2 (design system) are done. See
> [`docs/PROJECT_PROGRESS.md`](docs/PROJECT_PROGRESS.md).

## Requirements

- Node.js 22 or newer (the official `agentify-website` scripts require it)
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
npm run check:a11y -- http://127.0.0.1:8090/   # axe-core + keyboard checks on a served build

# serve the production build with the official static server
node ../agentic-web-reference/skills/agentify-website/scripts/serve_site.mjs dist --port 8090
```

## Project layout (current)

| Path                         | Purpose                                                                  |
| ---------------------------- | ------------------------------------------------------------------------ |
| `src/`                       | React app (bundled by Vite)                                              |
| `src/lib/publicModule.js`    | Loads modules from `public/` with the browser's native `import()`        |
| `public/runtime/`            | Official browser runtime, **copied unchanged** (see `runtime.lock.json`) |
| `public/core/`               | Shared store, one instance for React and the agent actions               |
| `scripts/verify-runtime.mjs` | Runtime integrity check                                                  |
| `src/styles/tokens.css`      | Design tokens (see `docs/DESIGN_SYSTEM.md`)                              |
| `src/components/ui/`         | Design-system primitives                                                 |
| `docs/`                      | Overview, architecture, specification version, design system, progress   |
| `vercel.json`                | Hosting headers (draft)                                                  |

## Privacy and keys

The project has no server-side secrets. A visitor's LLM key is entered in the runtime's
"AI model settings" panel and stays in that visitor's browser. See `.env.example`.

## License

Apache License 2.0, see [`LICENSE`](LICENSE). Third-party notices: [`NOTICE`](NOTICE). The
runtime in `public/runtime/` is Apache-2.0 (`public/runtime/LICENSE.txt`).
