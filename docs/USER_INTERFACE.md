# User interface

This document describes the user-facing pages: what each page contains, how it behaves and its
states. The pages were built in T4; the assistant became real in T9 and its partner in T12. Visual rules
(colours, type, primitives) are in `docs/DESIGN_SYSTEM.md`. Routes and file layers are in
`docs/FILE_STRUCTURE.md`.

## 1. Honesty rules for the interface

1. **Demonstration content is labelled everywhere.** Since T6 the site shows verified records
   (`docs/DATA_SOURCES.md`). The six fictional records now live in
   `tests/fixtures/demo-opportunities.json` and are served only to the automated tests, but the
   rules below still apply whenever a demonstration file is loaded:
   - Each record has `status: "demo"`, an id starting with `demo-`, an "Example …" title and
     provider, and addresses on `example.org` (reserved for examples, RFC 2606).
   - The UI shows a "Demonstration" badge on every card, a "Demonstration content" notice
     above every list and record, and "Not verified: demonstration record" on the detail page.
   - A unit test fails if any record breaks these rules.
2. **Fictional addresses are never links.** Demonstration source addresses are shown as text,
   marked "example address, not a real page".
3. **No application link without verification.** The Apply button appears only for
   `status: "verified"` records that have an `applicationUrl`. Otherwise the page says why it
   is missing.
4. **No simulated AI.** The assistant page never shows a made-up answer. Without an AI
   provider it says one is needed and sends nothing; when a turn fails it says why.
5. **The site describes itself truthfully.** The How it works page has a "What works today"
   table, with what each part needs. Component tests fail if a page calls a working part
   unfinished, or names a partner that the manifest does not allow (T14).

## 2. Pages

| Page         | Route                | Contents                                                                                                                                                                                                                                                                                                                                                                               |
| ------------ | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing      | `/`                  | Value proposition (tagline + lead); search entry point (→ discovery with `?q=`); link to the assistant; four category cards (→ discovery with `?category=`); featured opportunities (the first three records); four-step explanation of the agentic system; trust and source principles; footer                                                                                        |
| Discovery    | `/opportunities`     | Search form; category filter (radio group shown as pills); eligibility filter (confirmed for Somalia / not stated); cost filter (free or funded); sort (best match, deadline, recently verified, title); result count; opportunity cards; loading, empty and error states                                                                                                              |
| Detail       | `/opportunities/:id` | Category, title, provider, demonstration and eligibility badges; description; key facts (provider, level, format, duration, language, cost with note, deadline with days left or "closed"); eligibility text; country restrictions (grade, meaning, quoted source wording, source address); sources; verification panel (status, official source, apply link only when verified, save) |
| Assistant    | `/assistant`         | What is sent and where; status with Stop, provider and model; the runtime's chat, agents panel and AI model settings; the two agents; limits; setup steps; the partner site with its origin and network                                                                                                                                                                                |
| Saved        | `/saved`             | Saved cards (newest first), count, "Clear saved list" with a confirmation dialog, notice for saved records that no longer exist, empty state                                                                                                                                                                                                                                           |
| How it works | `/how-it-works`      | "What works today" table; the four parts; how a record is checked; meaning of each eligibility label                                                                                                                                                                                                                                                                                   |
| About        | `/about`             | Why it exists; who it is for; principles; the open agentic web; independence and licence                                                                                                                                                                                                                                                                                               |

Not-found (`*`, and unknown or malformed opportunity ids) and route errors are described in
`docs/FILE_STRUCTURE.md`.

## 3. Behaviour

### Discovery state lives in the URL

`?q=&category=&eligibility=&cost=&sort=`. This means:

- results can be shared and bookmarked;
- they survive a reload;
- the back button returns to the previous search.

`readFilters()` drops unknown values and trims the query to 100 characters, so a crafted URL
cannot inject anything. Defaults are left out of the URL.

Filter changes replace the history entry and keep the scroll position. A new search adds a
history entry. `update()` reads the browser's current URL rather than the last render, so two
quick changes in a row both apply. This was found by the dev-server test run.

Search: every word must appear in the title, provider, summary, level or category, with
accents and case ignored. Best-match ranks title matches above provider matches above summary
matches.

### Deadline sort and labels

Order: open fixed deadlines (soonest first), then rolling, then not stated, then closed.

Labels are worked out from today's date, compared as UTC calendar days:

- "Closes 15 March 2027 · 92 days left";
- the days-left part turns amber within 30 days;
- after the date: "Closed on …".

### Saved list

`localStorage` key `son:saved:v1`, in this browser only. No account is needed and nothing is
sent.

Stored data is checked on read:

- it must be an array of valid id slugs, with duplicates removed and at most 200 kept;
- anything else is ignored.

The list follows changes made in other tabs (`storage` event).

### Data access

Since T5, pages read the shared store (`public/core/opportunity-store.js`) through
`useOpportunityStore()`. The records are downloaded as `public/data/opportunities.json`, so
the loading and error states are real, and "Try again" downloads again. When verified data
arrives, only the data file changes. See `docs/STATE_MANAGEMENT.md`.

## 4. States

| Where            | Loading                                                                            | Empty                                                                   | Error                                                         |
| ---------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------- |
| Discovery        | Spinner "Loading opportunities" + three skeleton cards; results marked `aria-busy` | "No opportunities match", with "Clear search and filters"               | `role="alert"` "Opportunities could not load" + Try again     |
| Detail           | Heading "Loading opportunity" + spinner                                            | "Opportunity not found" / "not a valid opportunity address" + back link | Heading "This opportunity could not load" + alert + Try again |
| Saved            | Spinner                                                                            | "Nothing saved yet" + Browse opportunities                              | Alert + Try again (the stored list is kept)                   |
| Landing featured | Spinner                                                                            | (n/a)                                                                   | Message + Try again                                           |
| Assistant        | (n/a)                                                                              | Explanation in the empty log                                            | Field error "Write a message first."                          |

The detail page keeps one `PageHeader` in every state, so React updates the same `<h1>` and
the focus that navigation moved there is not lost when the record arrives.

## 5. Accessibility

- **Headings:** one `<h1>` per page. No skipped levels on any page at 1280, 768 or 390 px
  (tested). Cards take a `headingLevel` prop.
- **Labels:**
  - Every field has a visible `<label>`.
  - Hints and errors are tied with `aria-describedby`, and invalid fields get `aria-invalid`.
  - Filters are native `<select>` elements and a radio `<fieldset>`/`<legend>`.
  - The search form has `role="search"`.
- **Keyboard:**
  - Everything is reachable with Tab.
  - Category pills are real radio buttons (arrow keys move the choice), with a focus ring on
    the pill (`has-focus-visible`).
  - Save buttons are toggles (`aria-pressed`) that work with Space and Enter.
  - In the message field, Enter sends and Shift+Enter starts a new line.
  - The conversation log is focusable so it can be scrolled.
  - The dialog uses native `<dialog>` (focus trap, Escape).
  - After clearing the saved list, focus moves to the page heading.
- **Announcements:**
  - The result count is `aria-live="polite"`; the conversation is `role="log"`.
  - Errors use `role="alert"`.
  - Save buttons include the record title for screen readers ("Save Example …").
- **Colour:** meaning is always in words (badges carry text and an icon). Every colour pair
  used is in `check:contrast` (49 pairs pass). New pairs added in T4:
  - sage on pine in the home search panel, 4.81:1;
  - amber-ink "days left" on cards, 5.57:1;
  - focus ring on pine, 4.52:1;
  - input and chip borders, 3.99:1.
- **Layout:** mobile first. Grids go from 1 column to 2 (`md`) and 3–4 (`lg`). No horizontal
  overflow at 390, 768 or 1280 px (tested). Long source addresses wrap (`break-all` on the
  address only).

## 6. Components added in T4

| Component                                       | File                                         | Notes                                                                    |
| ----------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------ |
| `TextAreaField`                                 | `components/ui/Field.jsx`                    | Same label, hint and error wiring as `TextField`                         |
| `OpportunityCard`, `OpportunityCardSkeleton`    | `components/opportunity/OpportunityCard.jsx` | Title link + separate Save control; facts in a `<dl>`                    |
| `EligibilityBadge`, `DemoBadge`, `DeadlineText` | `components/opportunity/OpportunityMeta.jsx` | Text + icon, never colour alone                                          |
| `SaveButton`                                    | `components/opportunity/SaveButton.jsx`      | `aria-pressed` toggle                                                    |
| `SearchForm`                                    | `components/opportunity/SearchForm.jsx`      | Used on landing (inverse) and discovery                                  |
| `DemoNotice`                                    | `components/opportunity/DemoNotice.jsx`      | Shown whenever demonstration records are displayed                       |
| `useOpportunityStore` (T5)                      | `hooks/useOpportunityStore.js`               | Replaced the T4 `useAsync` / `useSaved` hooks; see `STATE_MANAGEMENT.md` |

## 7. Added after T4

Shared state (T5), verified data (T6), website actions with the approval dialog (T7), the
official runtime and its two agents (T8, T9), and the partner site (T12).

## 7a. Somali and English (T20)

- **Choice:** the header button shows the other language, written in that language (`SO` /
  `EN`, named "Af-Soomaali" / "English" with `lang=`). Below 640 px it moves into the menu.
  The choice is kept in this browser (`son:lang:v1`); `?lang=so` or `?lang=en` in an address
  sets it too. `public/theme-init.js` sets `<html lang>` before the first paint.
- **How:** `src/lib/i18n.js`. `t("English text")` returns the Somali entry from
  `src/lib/locales/so.js`, or the English when there is none. The dictionary is its own chunk,
  downloaded only when Somali is chosen.
- **Not translated:** the providers' record wording (titles, summaries, quoted requirements),
  names (the site, the two agents) and the official runtime's chat panel and buttons.
- **Made elsewhere:** readiness reasons and next steps come from `public/core` in English,
  because the agents read them too. The page translates them through the dictionary's
  `{name}` entries ("Needs at least {needed}.").
- **Dates:** "30 Juun 2027", with Somali month names written out (browsers differ).
- **Checks:** `npm run check:i18n` fails on any text without Somali, any unused entry and any
  entry whose placeholders differ; `tests/components/i18n.test.jsx` renders every page in
  Somali and fails on a missing entry; `check:a11y --somali` checks the longer labels.
- **The English legal text** (privacy, terms) is the official version; the Somali page says so.

## 8. Tests

| Command                         | What it covers                                                                                                                                                                                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                      | Query logic (filters, search, every sort, closed deadlines, URL sanitising) and the demonstration-record rules: 8 tests                                                                                                                                                   |
| `npm run check:pages -- <url>`  | 67 browser checks on every page: forms, filters, sorting, keyboard, loading / empty / error with retry, saved list (persist, cancel, clear, corrupt data), assistant page structure, heading order and overflow at three sizes, console, and no requests to other origins |
| `npm run check:routes -- <url>` | Routing (T3)                                                                                                                                                                                                                                                              |
| `npm run check:a11y -- <url>`   | axe-core, focus visibility, fonts, overflow, mobile menu                                                                                                                                                                                                                  |

The whole test plan, with the component and journey tests, is in `docs/TESTING.md`.

Screenshots: `docs/screenshots/t4-*.png`.
