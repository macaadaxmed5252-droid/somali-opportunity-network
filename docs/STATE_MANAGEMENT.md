# State management

How Somali Opportunity Network keeps its shared application state: one store, used by the
React interface and by the official agent runtime's website actions.

## 1. What the official runtime requires

Sources (read-only reference repository, `skills/agentify-website/`):

- `references/site_actions.md`, "Prepare the site code first":
  - The assistant must call the **same functions** as the page's own buttons. Use one page
    object and never a second one, because a second copy would have its own separate state.
  - The **state reader** returns plain JSON **copies**, with a **version number**.
  - Each **operation validates its whole input**, changes state, and returns the new state
    or a receipt.
  - It **refuses by returning** `{ok: false, reason, field}` and changes nothing. A thrown
    error is reported by the runtime as outcome `unknown`.
  - Operations do not move focus or reset forms.
  - Put **today's date** in the state, worked out on each read.
- §6, "Import it by the same URL": the actions module must import the state module **by the URL
  the page uses, without a `?v=` query**. A different URL creates a second copy of the module
  with separate state.
- `templates/site-actions.js`: the actions module imports the page's module and wraps its
  operations. It does not copy business rules.
- `runtime/action-transport.js`, `loadActionModule()`:
  - the runtime loads the actions module with a native `import(sameOriginAsset(base, path))`;
  - same origin only;
  - the module must export `registerActions(actions)`.

The runtime defines no subscription API: it reads state through actions. React needs to know
_when_ state changes, so the store adds the standard external-store contract used by
`useSyncExternalStore` (`subscribe`, `getSnapshot`). Nothing in it conflicts with the
official shape.

## 2. The store

`public/core/opportunity-store.js` is a plain ES module, served unchanged (not bundled). It
exports the page's single instance as `store` and a factory, `createOpportunityStore()`, for
tests.

```
public/core/opportunity-store.js   state, operations, subscriptions, persistence
public/core/opportunity-query.js   vocabulary, search / filter / sort (pure)
public/core/opportunity-schema.js  data schema v2, record validation, mapping to page records (T6)
public/data/opportunities.json     the verified records (see DATA_SOURCES.md)
```

### One instance

```
React (src/, bundled)                         Official runtime (public/runtime/, unchanged)
  storeClient.loadStore()                        loadActionModule() → import("/site-actions.js")
    → importPublicModule("/core/opportunity-store.js")      └─ import "/core/opportunity-store.js"
            └──────────────► https://<site>/core/opportunity-store.js ◄──────────┘
                              ONE module instance (the browser keys modules by URL)
```

- React imports it with `importPublicModule()` (`src/lib/publicModule.js`). That makes a
  native `import()` of the absolute URL, because Vite 8 would otherwise try to bundle the
  file (see `ARCHITECTURE.md` §2).
- The path is the constant `STORE_PATH` in `src/services/storeClient.js`. Never add a
  query string.
- Tested: `check:state` shows that the module is downloaded **once**, and that changes go
  both ways between React and the runtime's own loader and registry.
- A negative control shows that `…/opportunity-store.js?v=2` is a _separate_ instance whose
  changes React never sees.

### State (the snapshot)

```js
{
  version: 7,                       // +1 on every change
  records: {
    status: "idle" | "loading" | "ready" | "error",
    items: [/* validated records */],
    error: null | "message",
    dataset: "demo" | "verified",
    notice: "Demonstration records: …" | null,
    rejected: [{ id, problem }],    // invalid records that were dropped
  },
  saved: {
    ids: ["demo-cloud-bootcamp", …],   // newest first
    missingIds: [],                    // saved ids whose record is not in the data
  },
}
```

- `getSnapshot()` returns this object, **deeply frozen**, and the same object until the next
  change. React compares it by identity, so components re-render only after a real change,
  and nobody can change state without an operation.
- `getState()` is the official state reader. It returns a **fresh JSON copy** with
  `version`, `today: {date, label}` (from the clock, on every read), record status and
  counts, opportunity summaries, and the saved list. Changing the copy does not change the
  store (tested).

### Operations

| Operation            | Effect                                     | Refuses (returns `{ok:false, reason, field}`)                                   | Idempotent result                                                                      |
| -------------------- | ------------------------------------------ | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `load({force})`      | idle → loading → ready / error             | n/a                                                                             | Concurrent and repeated calls share one download. After an error, only `force` retries |
| `search(filters)`    | read                                       | unknown option, bad category / sort / filter, non-text or > 100-character query | n/a                                                                                    |
| `getOpportunity(id)` | read                                       | malformed id, unknown id, data not ready                                        | n/a                                                                                    |
| `listSaved()`        | read: `{items, missingIds}`                | data not ready                                                                  | n/a                                                                                    |
| `save(id)`           | add to the front of the list               | malformed id, unknown record, list full (200), data not ready                   | already saved → `changed: false`, no version change, no notification                   |
| `remove(id)`         | remove (also ids whose record disappeared) | malformed id                                                                    | not saved → `changed: false`                                                           |
| `toggle(id)`         | the page's Save button                     | as above                                                                        | n/a                                                                                    |
| `clearSaved()`       | empty the list                             | n/a                                                                             | already empty → `changed: false`                                                       |
| `removeMissing()`    | drop ids whose records no longer exist     | data not ready                                                                  | none missing → `changed: false`                                                        |

Every successful write returns `{ok: true, changed, saved, version, persisted}`.
`persisted: false` means browser storage refused the write: the list still works for this
visit.

### Subscriptions

- `subscribe(listener)` returns an unsubscribe function. Calling it twice is harmless.
- Listeners run after each commit, in order.
- A throwing listener is reported with `reportError`, and the others still run.
- The store's `storage` event listener on `window` is added with the **first** subscriber
  and removed with the **last** one. A page with no subscribed components keeps no listener.
- `subscriberCount()` exists so the tests can verify this.

## 3. React

| File                                 | Role                                                                                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/services/storeClient.js`        | `loadStore()` imports the store module once, and a failed import can be retried. `peekStore()` returns it synchronously once loaded                                            |
| `src/hooks/useOpportunityStore.js`   | The only hook. It returns `{store, snapshot, status, error, retry}`. It uses `useSyncExternalStore(store.subscribe, store.getSnapshot)` and starts `store.load()` (idempotent) |
| `src/services/opportunityFilters.js` | Discovery filters ↔ URL parameters (lenient: bad URL values are dropped). The store checks the same options strictly. A unit test keeps both option lists identical            |

- **Pages and components** read from the snapshot and call operations:
  - discovery calls `store.search(filters)` on render. It is pure and synchronous, and the
    page re-renders only when its URL or the store changes;
  - detail calls `store.getOpportunity(id)`;
  - saved calls `store.listSaved()`, `store.clearSaved()` and `store.removeMissing()`;
  - `SaveButton` calls `store.toggle(id)`.
- **Status** combines two steps: importing the store module and downloading the records.
  "Try again" retries whichever step failed.
- **Stale state** is prevented in four ways:
  - every reader uses the current snapshot, with no copies kept in component state;
  - the snapshot never changes in place;
  - discovery filter changes are built from the current URL, so two quick changes combine;
  - a load token makes sure only the newest load can write its result.
- **Memory leaks** are prevented because `useSyncExternalStore` unsubscribes on unmount.
  Tested: 7 subscribers on `/opportunities` drop to 0 on `/about`, and stay at 7 after five
  round trips.

## 4. Persistence policy

| Data                             | Kept where                           | Why                                                                                                                                                            |
| -------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Saved opportunity ids            | `localStorage["son:saved:v1"]`       | The visitor asked to keep them. Ids only, with no personal data. Stays in this browser and is never sent                                                       |
| Readiness profile (T18)          | `localStorage["son:profile:v1"]`     | The visitor filled it in. Education level, work years, age, English test and score, all optional. Never sent; the assistant reads only met / not met / unknown |
| Readiness profile, shared device | `sessionStorage["son:profile:v1"]`   | The visitor ticked "shared or public device": forgotten when the tab closes, never in both places                                                              |
| Recently viewed ids              | `localStorage["son:recent:v1"]`      | Last 6 opened opportunities, newest first, ids only (`src/services/recentViews.js`); a Clear button empties it                                                 |
| Discovery filters                | The URL                              | Shareable, and work with refresh and back. Nothing is stored                                                                                                   |
| Records                          | Not stored. Downloaded on each visit | Records must always be the current verified version                                                                                                            |
| Assistant conversation           | Component state only                 | Lost on leaving the page. No message is stored                                                                                                                 |
| AI provider key (later tasks)    | Handled by the official runtime      | Not part of this store                                                                                                                                         |

The readiness profile has its own store, `public/core/profile-store.js`, with the same
contract (one instance by URL, `subscribe`/`getSnapshot`, refusals as `{ok:false, reason,
field}`, `storage` events from other tabs). React reaches it through `hooks/useProfile.js`
over `services/profileClient.js`. A stored profile is validated like form input: any
malformed or unknown value makes the whole stored profile ignored. Saving an empty form
deletes it.

Stored data is **untrusted** on read: it must be an array of valid id slugs, with
duplicates removed and at most 200 kept. Anything else is ignored. If storage is blocked
(privacy mode), the store uses memory for the visit.

Changes made in another tab arrive through the `storage` event and are validated the same
way. The data file is also untrusted:

- invalid records are dropped and listed in `records.rejected`;
- duplicate ids are dropped;
- non-https links are rejected;
- every record is checked against the data schema (`opportunity-schema.js`, T6); unknown fields are refused, and only `verified` records are shown (`demo` ones only from a demonstration file);
- a file of the wrong shape (or invalid JSON) puts the store in the `error` state.

## 5. The website actions (T7)

`public/site-actions.js` imports `./core/opportunity-store.js`, which resolves to the same
URL as the page's `/core/opportunity-store.js`, and wraps `getState`, `search`,
`getOpportunity`, `isSaved`, `checkSave` and `save` without copying their rules.
`checkSave(id)` is the read-only check that `save` runs first, used before the visitor is
asked to approve. `search` also accepts `deadline: "open"`. See `WEBSITE_ACTIONS.md`;
`check:actions` proves the shared instance in the browser.

## 6. Tests

| Command                        | Count                                   | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                     | 44 (21 store + 8 query + 15 schema, T6) | load states and the single download; error and forced retry; refusal before ready; invalid data file and invalid records (javascript: links, http, demo + apply link, bad dates, duplicates); malformed stored data; add / remove / clear; duplicate save and remove (same snapshot, no notification); invalid and unknown ids; missing records and `removeMissing`; list limit; blocked storage; update from another tab; refresh (a new store reads the list); subscribe / unsubscribe / window listener released; throwing subscriber; frozen and stable snapshot; `getState` copy and date; search option checks; UI and store vocabularies identical |
| (mutation check)               | 3                                       | Breaking listener removal, duplicate handling or snapshot freezing each makes the suite fail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `npm run check:state -- <url>` | 23 (on the demonstration fixture)       | In the browser, through the official runtime: one module download at one URL; runtime → React and React → runtime for add, remove, duplicate, missing and invalid; state copy; `?v=` negative control; refresh persistence for React and runtime; only the saved list is stored; unsubscribe on navigation with a stable count; update from another browsing context with invalid data cleaned; missing-record cleanup; console clean                                                                                                                                                                                                                     |
| `npm run check:pages -- <url>` | 71                                      | All T4 page behaviour on top of the store (served the demonstration fixture), including loading / error / retry, plus 4 checks on the live dataset                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
