# User interface

This document describes the user-facing pages built in T4: what each page contains, how it
behaves, its states, and which parts work today versus which are placeholders. Visual rules
(colours, type, primitives) are in `docs/DESIGN_SYSTEM.md`. Routes and file layers are in
`docs/FILE_STRUCTURE.md`.

## 1. Honesty rules for the interface

1. **Demonstration content is labelled everywhere.** There is no verified data yet, so six
   fictional records (`src/services/demoOpportunities.js`) fill the interface:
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
4. **No simulated AI.** The assistant workspace never shows a made-up answer. After a message
   it shows a labelled _site notice_ ("Not sent: the assistant is not connected yet"), and a
   real link that searches the catalogue for the same words.
5. **Placeholders are marked.** Every panel that is only a layout carries a "Not connected
   yet" or "Preview" badge. The How it works page has a "What works today" table.

## 2. Pages

| Page         | Route                | Contents                                                                                                                                                                                                                                                                                                                                                                               |
| ------------ | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing      | `/`                  | Value proposition (tagline + lead); search entry point (→ discovery with `?q=`); link to the assistant; four category cards (→ discovery with `?category=`); featured opportunities (first three demonstration records, with the notice); four-step explanation of the agentic system; trust and source principles; footer                                                             |
| Discovery    | `/opportunities`     | Search form; category filter (radio group shown as pills); eligibility filter (confirmed for Somalia / not stated); cost filter (free or funded); sort (best match, deadline, recently verified, title); result count; opportunity cards; loading, empty and error states                                                                                                              |
| Detail       | `/opportunities/:id` | Category, title, provider, demonstration and eligibility badges; description; key facts (provider, level, format, duration, language, cost with note, deadline with days left or "closed"); eligibility text; country restrictions (grade, meaning, quoted source wording, source address); sources; verification panel (status, official source, apply link only when verified, save) |
| Assistant    | `/assistant`         | Status notice ("works now" / "not connected yet"); conversation log; message field (label, hint, error, 500-character limit, counter); agent status; results; sources; partner-sharing permission preview                                                                                                                                                                              |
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

Pages never import records. They call `src/services/opportunityService.js`:
`listOpportunities`, `getOpportunity`, `getOpportunitiesByIds`, `getFeatured`.

The records are downloaded as a separate chunk, so the loading and error states are real.
After a failed download, "Try again" downloads again. When verified data arrives, only the
service changes.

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

| Component                                       | File                                         | Notes                                                                 |
| ----------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------- |
| `TextAreaField`                                 | `components/ui/Field.jsx`                    | Same label, hint and error wiring as `TextField`                      |
| `OpportunityCard`, `OpportunityCardSkeleton`    | `components/opportunity/OpportunityCard.jsx` | Title link + separate Save control; facts in a `<dl>`                 |
| `EligibilityBadge`, `DemoBadge`, `DeadlineText` | `components/opportunity/OpportunityMeta.jsx` | Text + icon, never colour alone                                       |
| `SaveButton`                                    | `components/opportunity/SaveButton.jsx`      | `aria-pressed` toggle                                                 |
| `SearchForm`                                    | `components/opportunity/SearchForm.jsx`      | Used on landing (inverse) and discovery                               |
| `DemoNotice`                                    | `components/opportunity/DemoNotice.jsx`      | Shown whenever demonstration records are displayed                    |
| `useAsync`                                      | `hooks/useAsync.js`                          | Loading is derived from a request key; stale results ignored; `retry` |
| `useSavedIds`, `useIsSaved`, `saved`            | `hooks/useSaved.js`                          | `useSyncExternalStore` over `services/savedService.js`                |

## 7. Not in T4

The following are out of scope for T4 and are not built:

- AI agents, the runtime mount and website actions;
- real agent status, results and sources;
- partner permissions;
- verified data.

The interface marks each of these as not connected.

## 8. Tests

| Command                         | What it covers                                                                                                                                                                                                                                                         |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                      | Query logic (filters, search, every sort, closed deadlines, URL sanitising) and the demonstration-record rules: 8 tests                                                                                                                                                |
| `npm run check:pages -- <url>`  | 67 browser checks on every page: forms, filters, sorting, keyboard, loading / empty / error with retry, saved list (persist, cancel, clear, corrupt data), assistant input rules, heading order and overflow at three sizes, console, and no requests to other origins |
| `npm run check:routes -- <url>` | Routing (T3)                                                                                                                                                                                                                                                           |
| `npm run check:a11y -- <url>`   | axe-core, focus visibility, fonts, overflow, mobile menu                                                                                                                                                                                                               |

Screenshots: `docs/screenshots/t4-*.png`.
