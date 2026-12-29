# Public agent files (T10)

These are the files the site publishes so that browsers and other agent sites can find, load
and run its agent network. Each one was checked against the qualifying spec,
`worldwide_agentic_web_mvp_spec.md` (MVP Profile 0.2, which this repository treats as the
same as 0.3), and against the official `agentify-website` skill (`SKILL.md`,
`references/bundle_and_hosting.md`). Both are in `../agentic-web-reference`.

## 1. What is required, and what is published

| File (served at the site root)                                 | Spec                                          | Skill                                                 | Published                                                      | Made by                                                                   |
| -------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `agent-manifest.json`                                          | **Required** (§3.3)                           | Required                                              | Yes                                                            | Hand-written from `templates/agent-manifest.json`                         |
| `somali_opportunity_network.network.json` (resolved network)   | **Required** (§2, §3.3)                       | Required                                              | Yes                                                            | Generated: `npm run build:network` (official `build_network.mjs`)         |
| `links.json`                                                   | Listed in §3.3: publisher-owned peer-link map | Required (bundle layout)                              | Yes, added in T10                                              | Hand-written from `templates/links.json`                                  |
| `agent-mcp.json`                                               | Not in the spec                               | Required (bundle layout)                              | Yes                                                            | Generated from `manifest.agent_mcp`                                       |
| `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json` | Optional discovery (§3.3)                     | Required (bundle layout)                              | Yes                                                            | Generated from `manifest.linking` and `manifest.agent_mcp`                |
| `runtime/` (official browser runtime)                          | Runtime behaviour (§3.1)                      | Copy unchanged                                        | Yes                                                            | Copied; `npm run verify:runtime` proves it matches upstream byte for byte |
| `site-actions.js`                                              | Site actions (§2.1)                           | Required                                              | Yes                                                            | Hand-written (T7)                                                         |
| `bridge/action-bridge.html`, `bridge/agent-manifest.json`      | Cross-origin actions are an extension (§3.2)  | Written by the build                                  | Yes; shares four catalogue reads (`bridge/bridge-actions.js`)  | Generated                                                                 |
| `somali_opportunity_network.hocon`                             | HOCON is the canonical authoring form (§2)    | Source of truth                                       | Yes, as the readable source; the manifest does not point to it | Hand-written (T8)                                                         |
| Coded-tool bundle                                              | Optional                                      | Optional                                              | **No**: the network has no coded tools                         | —                                                                         |
| `/.well-known/agent-card.json` (A2A)                           | Optional, not used by the loader              | Optional                                              | **No**: no A2A service                                         | —                                                                         |
| `.well-known/nsdeploy/` folder                                 | Optional                                      | Not used: nsdeploy writes the two files above instead | **No**                                                         | —                                                                         |

`.network.json` is a naming convention, not a requirement (§3.3): runtimes use the path the
manifest gives. The site follows the convention.

## 2. `agent-manifest.json`

| Requirement                 | Value                                                                                                                                                                 | Why                                                                                                                                                                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Front agent identity        | `networks[0].front_man`: `opportunity_concierge`                                                                                                                      | It is an agent of the network, with a description and instructions                                                                                                                                                                                                  |
| Network definition location | `networks[0].hocon`: `./somali_opportunity_network.network.json`                                                                                                      | Relative to the folder that holds the manifest, so the site also works under a subpath                                                                                                                                                                              |
| Correct public URLs         | The peer-network URL is `<site>/somali_opportunity_network`: the runtime loads `<site>/agent-manifest.json` and picks the entry with exactly that name (§3.2)         | The network name, the file name, `links.json`, `agent_mcp` and `linking` all use the same name                                                                                                                                                                      |
| Network metadata            | `name`, `description`, `tags`, `sample_queries`; `brand`; `theme.primary` `#B3F81E`                                                                                   | The description and sample queries are the same as the network's `metadata`                                                                                                                                                                                         |
| Inference configuration     | `llm_router.base_url`: this site's no-key demo, `publisher_funded: true`; `byok_router`: `https://api.otari.ai/api/v1`; `mock: false`                                 | A script answers with no key; a visitor's key goes only to `byok_router` or the provider they choose (`LLM_CONFIGURATION.md`). The network's `llm_config.model_name` (`alibaba/qwen3.8-flash`) is only a hint: the caller's router and model take precedence (§2.1) |
| Peer policy                 | `peer_policy.mode: "closed"`, `allowed_peers: ["https://opportunity-compass.github.io"]`, `deny_origins: []`                                                          | Since T12 the concierge calls one partner network after a consent card (`PEER_INTEROPERABILITY.md`); no MCP server                                                                                                                                                  |
| Capability declarations     | `actions.agentTools`: the eight actions; `actions.module`, `actions.bridge`; `agent_mcp.available: false`                                                             | The same eight appear as `website_*` tools in the network and are registered by `site-actions.js`, each with an input and an output schema                                                                                                                          |
| Compatibility               | `deployment`: `static`, `self_contained_runtime`, `direct_byok`, no browser mock, no public MCP facade; protocol names `nsdeploy-link/v1` and `nsdeploy-agent-mcp/v1` | These match the runtime in `runtime/README.md`                                                                                                                                                                                                                      |

## 3. The resolved network

- The official build generates it: `build_network.mjs` parses the HOCON with the runtime's own
  parser, runs the runtime's validator, and writes JSON. Rebuilding in T10 gave the same bytes
  as the committed files.
- It is JSON (§2: "JSON is a valid HOCON serialization"). It contains no comments, includes,
  `${…}` substitutions or file paths. The authoring HOCON is a separate file, and the manifest
  does not point to it.
- The runtime's cross-compiled Neuro SAN validator (`kernel.js`, `validateNetwork`) reports
  0 errors.
- Every agent and tool an agent names exists, and every agent can be reached from the front
  agent. Two agents use an LLM: `opportunity_concierge` and `opportunity_researcher`. The five
  `website_*` tools are toolbox references, which the runtime fills from the registered actions.
- No private context: the network allows no `sly_data` fields and binds no links.

## 4. Hosting: content types and CORS

| Paths                                                                                                                                   | `Access-Control-Allow-Origin` | Why                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `agent-manifest.json`, `*.network.json`, `links.json`, `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json` | `*`                           | Public agent artifacts that other sites' browsers read (§3.4). These are the same six paths as the skill's `serve_site.mjs`                                                               |
| Everything else: `site-actions.js`, `bridge/`, `runtime/`, `data/`, the pages                                                           | none                          | Actions, data and pages stay on this origin (§3.3: "Only public agent artifacts require cross-origin access"). The bridge reads its own manifest from inside its frame, on its own origin |

- No credentials are allowed with CORS. The artifacts contain nothing private.
- `runtime/sandbox-worker.js` is served with
  `default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'`.
- Nothing sends `X-Frame-Options` or `frame-ancestors`, so other sites can frame the bridge.
- `vercel.json` sets these headers for production. In T10 it lost one rule that was not needed:
  CORS on `bridge/agent-manifest.json`.
- Vercel serves an existing file before the SPA rewrite, so every artifact keeps its own
  content type (`application/json`, `text/javascript`, `text/html`).
- A path with no file falls back to `index.html`. That is why `links.json` must exist: the
  runtime fetches it on every start, and without the file it would have received the HTML page.

## 5. Security of the published content

`check:public` scans every text file in `dist/` (72 files) for:

- API keys and tokens (OpenRouter, Otari, OpenAI, Google, Groq, GitHub, private keys, bearer
  tokens);
- internal filesystem paths;
- `localhost` and loopback URLs outside the runtime's own code;
- personal email addresses;
- `.env`, test, script and source-map files.

None were found. The only email address in `dist/` is the license credit of the js-sha256
author, inside the unchanged official runtime.

Everything in the network file, including the instructions, is public by design (spec §2.2).
It holds no secrets.

## 6. Validation

```shell
npm run build
node ../agentic-web-reference/skills/agentify-website/scripts/serve_site.mjs dist --port 8090
node ../agentic-web-reference/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8090/somali_opportunity_network
npm run check:public -- http://127.0.0.1:8090
```

| Check                                                                                                                                                        | Result                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Official `check_partner.mjs` (reads the manifest, network, `links.json` and bridge as a caller does, and validates the network)                              | "OK: … can be called from other sites"                                                                            |
| `check:public`: status, content type and CORS of 13 files; manifest; network schema; cross-references; `vercel.json`; content scan; since T11 the page's CSP | 64/64 (61 in T10, 63 in T11, 64 since T12; since T13 it checks that pages refuse framing and the bridge does not) |
| Mutation test: delete `links.json`, add an unknown agent, change `agent-mcp.json`, add a key and a localhost URL                                             | 8 checks failed, as expected; restored → 61/61                                                                    |
| `npm run build:network`                                                                                                                                      | Regenerated files are identical to the committed ones                                                             |

Production (T15) is Cloudflare Pages, which reads `public/_headers`; `check:public` compares it with `vercel.json`. On https://somali-opportunity-network.pages.dev: `check:public` 65/65 and the official `check_partner.mjs` OK (`DEPLOYMENT.md`).
