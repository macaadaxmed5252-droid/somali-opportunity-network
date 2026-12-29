# LLM configuration (T9)

The two-agent network (`docs/AGENT_NETWORK.md`) runs in the visitor's browser on the official
runtime (`public/runtime/`, unchanged). The site has no server and pays for no model calls:
each visitor brings their own AI provider (BYOK, spec §4 "Optional BYOK" and "Static BYOK
option"). This page explains how inference is routed, which providers fit, how to set one up
safely, and how it was tested.

## 1. How a request flows

```
visitor's browser (assistant page)
  public/site.js ── boot() ──► runtime: Engine, LlmClient, runner, chat UI
     │                              │
     │                              ├─ opportunity_concierge ──► opportunity_researcher
     │                              │        (delegation, runtime/runner.js)
     │                              ├─ website_* tools ──► public/site-actions.js ──► verified data
     │                              │
     │                              └─ POST <router>/chat/completions  (key in Authorization)
     ▼                                         │
  status, Stop, provider and model shown       ▼
                                      the AI provider the visitor chose
```

- **Router selection** (`runtime/engine.js`, `selectTopRouter`): `llm_router.base_url` is this
  site's own no-key demo (section 1.1), marked `publisher_funded`. `byok_router` is hosted Otari
  (`https://api.otari.ai/api/v1`): the runtime switches to it as soon as a key is set. A router the
  visitor picks in ⚙ AI model settings overrides it.
- **Model:** the network's `llm_config.model_name` (`alibaba/qwen3.8-flash`, an Otari model),
  unless the visitor sets one in the settings.
- **Peers:** one, Opportunity Compass (`allowed_peers`, closed policy; T12). Its network runs on
  this caller's router in this browser and never receives the key; `check:partner` checks it (spec §4 "Router-only
  disclosure", `selectPeerRouter`).

### 1.1 Demo mode, with no key (since 2026-12-29)

`server/demo-model.js` answers `/api/demo/v1/chat/completions` in the OpenAI format. It is a
script with fixed word lists, not an AI model. The runtime runs the published network on it
unchanged, so both agents, the website actions and the approval steps are the real ones.

- **Honest:** the chat's badge, settings line, greeting, status and every answer say it is a script.
- **Grounded:** each fact is copied from a website action's result in the same request.
- **No key:** the runtime sends none to a `publisher_funded` router, `public/site.js` refuses to
  send one, and the endpoint never reads the header.
- **Keeps nothing:** no storage, log, secret or outgoing request, so it costs nothing to run.
- **Limits:** it knows common questions in English and Somali and does not use earlier messages. An
  off-topic or unclear question gets a message with examples. It never asks the partner site.

### 1.2 When a provider refuses

`public/core/provider-help.js` replaces the provider's text with what happened and what to do, in
the language of the question: no credit (402), refused key, unknown model, limit, busy, unreachable.
No credit or a refused key ends the question at once, so the agents cannot answer around it.

## 2. Provider choice and trade-offs

The runtime supports any OpenAI-compatible router that allows browser CORS. Its settings panel
offers these (`runtime/ui.js`, `API_KEY_PROVIDERS`):

| Provider                      | How the visitor connects                                                                                                  | Strengths                                                                                                                     | Limits                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Otari** (published default) | **Connect with Otari** (sign in, approve a key with a spending limit and expiry, nothing to copy), or paste an `otk_` key | The reference default for agentified sites; matches the network's model; the visitor sets the limit and expiry when approving | Billing may be required; the network's default model is an Otari model      |
| **OpenRouter**                | **Connect with OpenRouter** (sign in, approve, nothing to copy), or paste an `sk-or-` key                                 | Many models behind one key; the Connect flow uses a free model; tested live in T8 and T9 with `openai/gpt-4o-mini`            | Free models have a daily limit and weaker tool use; paid models need credit |
| Google AI Studio, Groq        | Paste a key                                                                                                               | Free tiers                                                                                                                    | Tool-call reliability varies by model; free-tier limits                     |
| OpenAI, Anthropic             | Paste a key                                                                                                               | Strong tool use                                                                                                               | Billing required                                                            |

**Decision.** Keep **Otari** as the published default. It is what the official skill and
template use, and its Connect flow lets the visitor approve a key with a spending limit and
expiry. Also offer **OpenRouter** through the runtime's own Connect button. OpenRouter is the
recommended choice for the owner's own testing: it has a key already, and the network was
validated on it. The site does not need its own credentials for either. A visitor's key never
leaves their browser except to the provider they choose.

Not chosen: a publisher-funded default router. It would let visitors chat without a key, but a
static site cannot hide a key, so it needs a separate proxy with spending caps
(`bundle_and_hosting.md`, "Paying for visitors' model calls"). That is outside T9.

**Model advice.** Pick a model that reliably makes tool calls. Without tool calls the agents
cannot delegate or read the records. Small models can follow tool results better than
instructions, which is why the actions return `next_step` and `official_url`
(`AGENT_NETWORK.md` §3).

## 3. Setting up a provider (the only supported way to enter a key)

A key is never asked for in chat, never put in a URL (the runtime removes `?key=` and ignores
it), and never stored in this repository.

1. Open the site's **Assistant** page.
2. Expand **⚙ AI model settings** below the chat.
3. Choose one:
   - **Connect with OpenRouter** or **Connect with Otari**: sign in on the provider's page and
     approve a key for this site. Nothing is copied by hand. Set a low spending limit there.
   - Or select a provider button, create a key on its site, paste it into **API key**, and
     select **Save and start**. For another provider, open **Advanced settings (optional)**
     and enter its base URL and model.
4. The page reloads. **Assistant status** then shows **Ready**, the provider's host and the
   model. The key itself is never shown.
5. To remove the key: **Advanced settings (optional)** → **Delete setup**, then close the tab
   (the tab keeps using the key until it is closed).

Where the key lives:

- in this site's `localStorage` (`nsweb-byok-profiles-v1`) and the tab's `sessionStorage`;
- on `localhost` and `127.0.0.1` only, also a cookie, so settings follow local ports. Any local
  site can read that cookie, so use a key with a low limit for local tests.

Any script on the page could read the key (spec §4 "Threat boundary"). The site therefore loads
no third-party scripts, and fonts are self-hosted. Since T11 the built page also carries a
Content-Security-Policy (`vite.config.js`): only the site's own scripts run, every HTML write
goes through the runtime's Trusted Types policy, and `connect-src` allows any https router
plus a router on the visitor's own computer.

**For the automated live tests only** (`npm run live:network`, `npm run check:assistant --
--live`): the key can come from a git-ignored `.env.local`, created in PowerShell without the
key appearing on screen:

```powershell
$k = Read-Host "Paste API key" -AsSecureString
$p = [System.Net.NetworkCredential]::new("", $k).Password
Set-Content -Path .env.local -Encoding ascii -Value @("LLM_API_KEY=$p", "LLM_BASE_URL=https://openrouter.ai/api/v1", "LLM_MODEL=openai/gpt-4o-mini")
```

Delete `.env.local` afterwards. Git ignores it (`.env.*`, `*.local`).

## 4. What the assistant page adds to the runtime

`public/site.js` (adapted from the skill's `templates/site.js`) and `src/pages/AssistantPage.jsx`:

| Feature                                | How                                                                                                                                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime integration                    | `boot()` on a mount with the `header`, `chat`, `agents` and `settings` slots. Booted once per page load; leaving the page detaches it and keeps the chat (`useAssistant`)                          |
| Concierge, Researcher, website actions | From the manifest: the network file and `site-actions.js`, loaded by the runtime itself                                                                                                            |
| Execution states                       | From the runtime's trace events: Starting, AI provider needed, Ready, Working (with the agent and step), Answered, Could not finish, Stopped, Unavailable                                          |
| Model configuration                    | The runtime's settings panel. The page shows the active router host and model                                                                                                                      |
| Visible errors                         | The runtime's messages in the chat: 401 "did not accept the key", 429 "has reached its limit", 5xx "is busy or unavailable", connection failures, missing key. The status shows "Could not finish" |
| Cancellation                           | A **Stop** button while a turn runs (see below)                                                                                                                                                    |
| Bounded execution                      | The runtime's own limits per question: 90 s, 24 agent runs, `max_steps` 12 per agent, history 24 messages, 4 remote calls. The page states them                                                    |
| Approval for writes                    | `save_opportunity` still needs the visitor's approval in the page's dialog (T7)                                                                                                                    |

**Stop.** The runtime has no cancel for a running turn. Its steering (typing a new message
while it works) redirects the turn but does not end it. So `site.js` gives each model call of
the running turn an extra `AbortSignal`, through the `signal` option the runtime's `LlmClient`
already passes to `fetch`. Stop aborts the call in flight, and every later model call of that
turn fails at once. The turn ends as "Stopped by you. Nothing more runs for this request."
Website reads already running finish; nothing is repeated. A save waiting for approval still
needs the visitor's answer. No runtime file is changed: the hook wraps the engine instance, as
the official `site.js` already does for `onActionConfirm`.

**Styling.** `src/styles/assistant.css` adapts the template's `assistant.css` to the site's
tokens. It also overrides one runtime colour (`.ns-hint.warn`, `#b45309`), which is under 4.5:1
on the site's ivory.

## 5. Validation

`npm run check:assistant -- <preview-url> [--live]` (`scripts/check-assistant.mjs`) drives the
real page in headless Chrome. A local OpenAI-compatible router (`scripts/lib/mock-router.mjs`)
produces faults on demand: 401, 429, 503, a dropped stream, a slow reply and a tool error. A
real provider cannot be made to show these. `--live` adds a real provider.

The results of each run are in `docs/PROJECT_PROGRESS.md` (T9 evidence).
