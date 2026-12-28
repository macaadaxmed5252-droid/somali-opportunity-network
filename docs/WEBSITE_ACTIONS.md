# Website actions

The site's real capabilities, exposed to agents through the official agentify-website
workflow (T7).

| File                                             | Role                                                                                                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public/agent-manifest.json` → `actions`         | Registration: the module, and the names that become agent tools (`agentTools`)                                                                           |
| `public/site-actions.js`                         | The eight actions (T7, plus `get_partner_sites` in T12, `check_my_readiness` in T18 and `get_my_plan` in T19). Each wraps the shared store the page uses |
| `public/core/opportunity-store.js`               | The rules: search, filters, record lookup, `checkSave`, `save`                                                                                           |
| `public/core/action-approval.js`                 | The visitor's approval for writes (§4)                                                                                                                   |
| `src/components/layout/ActionApprovalDialog.jsx` | The page's approval dialog (mounted on every page)                                                                                                       |

## 1. What the official workflow requires

Sources (read-only reference repository):

- `skills/agentify-website/references/site_actions.md`
- `templates/site-actions.js`
- `runtime/actions.js`, `runtime/action-transport.js` and `runtime/runner.js`
- the MVP specification, `docs/worldwide_agentic_web_mvp_spec.md`

**Registration:**

- The manifest's `actions.module` exports `registerActions(actions)`, which calls
  `actions.register(definition)` once per action.
- Only names listed in `actions.agentTools` become model tools, named `website_<name>`
  (`runner.js`, `buildToolTable`). The proposed names are kept; the runtime adds the prefix.
- Only `local-only` actions become tools, and only for the site's own top-level networks.
- A partner network never gets them (`websiteToolRefusal`). The browser test checks both.

**Definition fields:**

- `name`, `description`, `inputSchema`, `effect`, `execute`;
- `outputSchema` and `timeoutMs`, which are also used here.

**Schema subset:**

- The allowed keywords are `type`, `properties`, `required`, `additionalProperties: false`,
  `items`, `enum`, `minimum`/`maximum`, `minLength`/`maxLength`, `minItems`/`maxItems`,
  `format` and `description`.
- The runtime checks arguments **and results** against it. It refuses any key the schema
  does not list.
- There is no `null` type, so results leave out unknown values instead of sending `null`.

**Results (receipts):**

- `{status: "succeeded", result}`;
- `{status: "unknown", error}` when `execute` throws, times out or returns data that breaks
  `outputSchema`. The agent must not retry it;
- arguments that break the schema never run.

**Operations:** refuse by returning `{ok: false, reason, field}` and change nothing (§2 of
`site_actions.md`). The actions module imports the page's module by the same URL (§6).

**Effects:**

| Effect         | Meaning                                                       |
| -------------- | ------------------------------------------------------------- |
| `read`         | Changes nothing                                               |
| `write`        | A change the visitor can see and undo on the page             |
| `irreversible` | Cannot be undone; only this effect opens the runtime's dialog |

**MCP:**

- The site is a static bundle, so the manifest says `agent_mcp.available: false`, with the
  official template's reason.
- The capabilities are callable through the **registered local site action** mechanism,
  which the specification lists under "Handle local site actions". The browser test proves
  this with the runtime's own code.

## 2. The actions

All seven validate twice:

- the runtime checks arguments against the schema before `execute` runs;
- the store checks again, and direct calls check `limit`, `sort`, `open_only` and
  duplicates too.

Every id argument is an `enum` built from the loaded, verified catalogue at registration,
so the model cannot name an opportunity that does not exist. Every result includes
`today: {date, label}`, because the model has no clock.

### search_opportunities (`read`)

- **Purpose:** find opportunities by words such as a subject, provider or level. It
  searches only this site's verified records, never the web.
- **Input:**
  - `query`: text, 1 to 100 characters, required. It is plain text, folded and matched as
    words; it is never a regular expression or code.
  - `category`: optional, one of `scholarship`, `course`, `tech_program`, `resource`.
  - `limit`: optional, 1 to 25, default 10.
- **Output:** `{ok, today, query, category?, next_step?, count, shown, total_records, results[]}`. Each
  result is a summary:
  - `id`, `title`, `provider`, `category`, `category_label`, `summary`;
  - `somalia_eligibility {status, meaning, evidence?, evidence_source?}`;
  - `cost`, `certificate`;
  - `deadline {kind, status, text, date?, date_label?, days_left?, note?}`;
  - `level`, `verified_on`, `official_url` (the provider's page: the only link to give), `page` (this site's path);
  - `needs_recheck`, only when the record was last checked more than 180 days ago: the model
    must tell the visitor to confirm every detail on the official site (V-4);
  - `saved` (whether the visitor saved it).
- **Errors:**
  - a blank query → `{ok:false, field:"query"}`;
  - data not loaded → `field:"records"`;
  - schema violations never run.

### filter_opportunities (`read`)

- **Purpose:** list opportunities by structured criteria, optionally narrowed by subject words.
- **Input** (all optional):
  - `query`: subject or skill words, up to 100 characters (T8). Without them, a list is not
    about any subject;
  - `category`;
  - `somalia_eligibility`: `confirmed` (Somalia named, or all countries accepted) or
    `not_stated`;
  - `cost`: `no_cost` (free or fully funded; loans are left out);
  - `open_only`: boolean. It leaves out closed rounds and passed deadlines;
  - `sort`: `deadline` (default), `verified` or `title`;
  - `limit`.
- **Output:** `{ok, today, filters, next_step?, count, shown, total_records, results[]}` (the same
  summaries as above).
- **`next_step`** (search and filter, T8): only when nothing matches. For each condition
  that, dropped alone, would give results, it says how many. It runs only more store
  searches, so it changes nothing. It tells the agent to report those records with what they
  do not state, instead of "nothing found" (`docs/AGENT_NETWORK.md` §3).
- **Errors:** bad values are refused by the schema. Direct calls get `{ok:false, field}`.

### get_opportunity_details (`read`)

- **Purpose:** everything the detail page shows about one opportunity.
- **Input:** `id`, an enum of real ids, required.
- **Output:** `{ok, today, opportunity}`. `opportunity` has the summary fields plus:
  - `description`, `eligibility`;
  - `cost_details {type, label, certificate, certificate_label, note?}`;
  - `mode`, `duration`, `language`, `notes?`, `tags`;
  - `sources[]`, `verification`.

  Unknown facts say "Not stated" or are left out. They are never guessed.

- **Errors:** an unknown or malformed id is refused by the schema. Direct calls get
  `{ok:false, field:"id"}`.

### compare_opportunities (`read`)

- **Purpose:** compare 2 to 4 opportunities side by side.
- **Input:** `ids`, an array of 2 to 4 real ids, required. Duplicates are refused with
  `{ok:false, field:"ids"}`, because the schema subset has no `uniqueItems`.
- **Output:** `{ok, today, opportunities[], same_in_all[], different[]}`.
  - Each row has: `id`, `title`, `provider`, `category`, `somalia_eligibility`, `cost`,
    `certificate`, `deadline`, `deadline_status`, `days_left?`, `level`, `mode`,
    `duration`, `verified_on`, `needs_recheck` (when stale), `official_url`, `saved`.
  - `same_in_all` and `different` name the compared fields.

### get_partner_sites (`read`, T12)

- **Purpose:** give the concierge the partner sites it may ask, with each one's page link, so it
  can send the visitor there (the template's `partner_rules` name this action).
- **Input:** none (`additionalProperties: false`).
- **Result:** `partners`, each with `name`, `page_url`, `origin`, `tool_name`, `answers`,
  `receives` and `cannot`, from `public/core/partner-sites.js`, the list the page panel shows.
- It contacts no site and changes nothing. It is local-only: not shared through the bridge.

### save_opportunity (`write`)

- **Purpose:** add one opportunity to the visitor's saved list in this browser. It does not
  apply to the opportunity or contact anyone.
- **Input:** `id`, a real id, required.
- **Effect:** `write`. The change is visible right away (the Save button and the Saved page)
  and can be undone on the page.
- **Authorization:**
  - the action is `local-only`, so only this site's own agents in the visitor's tab get it;
  - partner networks never do;
  - the visitor approves each save (§4).
- **Confirmation:**
  - The page's dialog "Save this opportunity?" shows the item, the provider, where it is
    saved, and the exact call (action, origin, arguments).
  - Only **Save it** writes. **Don't save**, Escape or × decline.
  - If the item is already saved, nothing changes and no dialog opens.
- **Output:** `{ok, changed, id, title, saved, saved_count?, persisted?, note}`.
- **Errors:** each returns `{ok:false, reason, field}` and writes nothing:
  - Declined, no dialog on the page, another approval already open, or timed out
    (120 s): `field: "approval"`, `declined: true`.
  - Unknown id, list full, or data not ready: the store's refusal.
  - The store runs the same check again after approval, in case the state changed while
    the dialog was open.

### `check_my_readiness` (read, T18)

- **Purpose:** "Ma u qalantaa?" Compares the profile the visitor filled in on `/profile`
  (kept in their browser, `public/core/profile-store.js`) with the published entry
  requirements of opportunities (schema v3), using `public/core/readiness.js`. No model and
  no request are involved in the comparison.
- **Input:** `{ ids? }`: 1 to 4 different ids from the catalogue enum. Without ids, every
  opportunity that has requirements is summarised, best fit first.
- **Output:**
  - no profile: `{ok, profile: "missing", profile_page: "/profile", next_step, note}`;
  - otherwise `{ok, profile: "ready", profile_page, profile_fields, note, not_recorded?,
results}`. Each result has `verdict` (`meets_all_listed`, `partly_known`,
    `misses_some`), `met`, `not_met`, `unknown`, `total`, Somalia status, deadline, links,
    and, with ids, every requirement as `{kind, status, text, reason, source}`.
- **Privacy:** the result names which profile fields are filled, never their values (no age,
  years or score), and no reason repeats them. Tests check this.
- **Not a decision:** `note` says only the provider decides. `other` requirements and those
  without a number are always `unknown` ("Check yourself").
- **No write:** the assistant has no action that changes the profile. Only the visitor fills
  it in or deletes it on the page.

### `get_my_plan` (read, T19)

- **Purpose:** the visitor's application plan for the opportunities they saved, the same plan
  the Saved page shows (`public/core/plan-store.js` `buildPlan`).
- **Input:** none.
- **Output:** nothing saved: `{ok, saved_count: 0, saved_page, next_step, note}`. Otherwise
  `{ok, saved_count, saved_page, profile, next_deadline?, note, items}`; each item has its
  deadline text and `deadline_status` (`soon` within 14 days, `open`, `no_date`, `closed`),
  `documents_total`, `documents_ready`, `documents_to_prepare` (names), the readiness verdict
  and one `next_step`.
- **Dates:** only a confirmed (`fixed`) deadline counts down. Rolling, varies, not announced
  and not stated are never turned into a date.
- **No write:** the visitor ticks documents and downloads the calendar file (`.ics`, alarms 14
  and 3 days before) themselves on the Saved page. No action ticks, unticks or downloads.

Not exposed: removing or clearing saved items, ticking documents, the calendar file, and applying. Removal stays on the page.
Applying happens on the provider's site, and the assistant must never claim it happened.

## 3. Security

| Rule                      | How                                                                                                                                                                                             |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Validate all input        | Runtime schema check (types, lengths, counts, enums, no extra keys), then the store's own checks                                                                                                |
| Prevent injection         | Queries are plain text, matched as words. No `eval`, regular expressions, HTML or SQL. Results are JSON data, which the runtime clones and checks against `outputSchema`                        |
| No arbitrary URL fetching | No action takes a URL. The only request is the store's own same-origin `/data/opportunities.json`. The runtime loads action modules only from the site's own origin (`sameOriginAsset`)         |
| No unauthorized writes    | One write, `local-only`, approved by the visitor in the page's dialog. It fails closed with no dialog, while another approval is open, or on timeout. A late click after a timeout cannot write |
| Known ids only            | `enum` of verified ids in every id argument, and `isId` plus a catalogue check in the store                                                                                                     |
| No private data           | Results hold only the published records plus each record's own `saved` flag. The saved list, storage keys and other browser data are never returned                                             |
| Reads never mutate        | Tested: the store version, the saved list, storage, the URL and form values are identical before and after every read                                                                           |

## 4. The write-confirmation gap, and how the site closes it

The specification says the runtime "MUST validate arguments and show the user the
destination and arguments before a write or irreversible operation". The pinned runtime
asks only before `irreversible` actions. `site_actions.md` says so ("tell the user about
this gap"), and the runtime is kept byte-identical (`verify:runtime`).

Calling a save `irreversible` would be wrong, because it can be undone. So the save stays
`write`, and its own `execute` asks the visitor through `public/core/action-approval.js`:

- The page's `ActionApprovalDialog` installs itself as the approver.
- With no approver, every request is declined.
- The request carries the action, origin and arguments, as the specification requires.

When the runtime gains write confirmation, this gate can be removed without changing the
action's interface.

## 5. Tests

| Command                                   | Count | What it proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test` (`tests/siteActions.test.mjs`) | 14    | Registration through the runtime's `ActionRegistry`: names, effects, local-only, `outputSchema`, id enums, no URL arguments. Each action on the live data: every filter and sort, every record's details, every pair compared through the runtime's output check. Refusals and schema rejections, including injection strings. Reads change nothing. The save gate: no dialog, decline, approve, already saved, busy dialog, timeout with a late click. No private data. One data request                                                                  |
| (mutation check)                          | 8     | Each deliberate bug fails the suite: skipping approval, a read that writes, an invented id in the enum, save marked `read`, duplicates allowed in compare, busy dialog not refused, timeout ignored, an output key outside the schema                                                                                                                                                                                                                                                                                                                      |
| `npm run check:actions -- <url>`          | 23    | In Chrome, through the documented integration: the site's `/agent-manifest.json` → `loadActionModule` → `buildToolTable` (five `website_*` tools; none for a partner) → `dispatchToolCall` for every tool. Reads leave the page unchanged. The runtime rejects bad arguments. The real dialog: content, focus and axe with the dialog open. Decline, Escape and approve, then the page's Save button updates at once, storage and the Saved page agree, and a repeat save is a no-op. With no dialog the write is refused. Console clean, no other origins |
