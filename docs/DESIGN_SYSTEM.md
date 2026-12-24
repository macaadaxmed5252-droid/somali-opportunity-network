# Design system

Somali Opportunity Network should feel clear, trustworthy and modern. Since 2026-12-20 the
brand is **Brand 3, "Electric Intelligence"**: a dark charcoal site, cream text, and one neon
lime that marks every action. Green light and faint circuit lines give the bands depth. A serif
voice still gives the headings authority.

- **Tokens:** `src/styles/tokens.css` (the single source of truth)
- **Global element styles:** `src/styles/base.css`
- **Primitives:** `src/components/ui/` (import from `src/components/ui/index.js`)
- **Logo:** `src/components/brand/Logo.jsx`, `public/brand/*.svg`, `public/favicon.svg`
- **Reference sheet:** `src/design-system/DesignSystemPreview.jsx` (shown at `/` until T6)
- **Screenshots:** `docs/screenshots/t2-*.png`

## 1. Principles

1. **Trust first.** Information hierarchy comes before decoration. No gradients, glows, neon or
   glassmorphism.
2. **Restraint.** Cards are flat with a hairline edge. There is one raised shadow and one overlay
   shadow. Radii are small (4–10 px). Use pills only for dots.
3. **Meaning in words.** Status is always text, plus an icon, plus colour. Colour is never the
   only signal (WCAG 1.4.1).
4. **One accent.** Amber appears once or twice per view: the main call to action, the
   destination node of the logo, or a highlighted label on a dark band.
5. **Tokens only.** Components never contain raw colours. `npm run check:tokens` enforces this.

## 2. Colour

### Approved brand palette (Brand 3, "Electric Intelligence")

| Token        | Value     | Use                                                                    |
| ------------ | --------- | ---------------------------------------------------------------------- |
| `charcoal`   | `#111C1F` | Page background, bands; text on lime                                   |
| `lime`       | `#B3F81E` | Primary action (buttons), logo, links, "Network", active nav item      |
| `cream`      | `#F4F5F0` | Headings and body text                                                 |
| `panel`      | `#171E23` | Cards and panels                                                       |
| `pill`       | `#141F22` | Category pills, sunken wells                                           |
| `slate`      | `#232E32` | Search bar, card borders, raised elements                              |
| `lime-soft`  | `#C5F467` | Secondary accent: tags, badges, sparkles; button hover                 |
| `glow-green` | `#275922` | Centre of the hero glow (**decorative only**)                          |
| `deep-green` | `#12311F` | Edge of the hero glow, melts into the background (**decorative only**) |
| `circuit`    | `#2B5E1C` | Circuit lines in the bands (**decorative only**)                       |
| `grey`       | `#BCBFC0` | Small text: provider, deadline, labels                                 |
| `gold`       | `#EAD50C` | Scholarship trophy icon (**small icons only**)                         |
| `gold-dark`  | `#D9B90F` | Trophy handles and base (**small icons only**)                         |

Rules from the brand brief:

- Text on lime is charcoal, never white.
- Lime (`#B3F81E`) is the first action colour (buttons). Soft lime (`#C5F467`) is the second
  (tags, badges).
- The dark greens are decoration only: never a text colour.
- Gold only on small icons (`svg.lucide-trophy` in `base.css`).

### Supporting tones (added for accessibility)

| Token        | Value     | Why                                                                 |
| ------------ | --------- | ------------------------------------------------------------------- |
| `steel`      | `#6B7578` | Input and checkbox borders: 3.56:1 on panels (slate is only 1.25:1) |
| `lime-tint`  | `#1E2F1E` | Success and selection background                                    |
| `gold-tint`  | `#2A2A16` | Warning background                                                  |
| `coral`      | `#FF8A80` | Errors and the danger button (charcoal text on it, 7.6:1)           |
| `coral-soft` | `#FFA39B` | Danger button hover                                                 |
| `coral-tint` | `#3A1F22` | Error background                                                    |

### Semantic tokens (use these in components)

| Group    | Tokens                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------- |
| Surfaces | `canvas`, `surface`, `sunken`, `inverse`, `inverse-raised`                                                                |
| Text     | `ink`, `ink-strong`, `ink-muted`, `ink-accent`, `ink-inverse`, `ink-inverse-muted`, `ink-inverse-accent`                  |
| Lines    | `line` (decorative), `line-strong` (controls)                                                                             |
| Actions  | `action`, `action-hover`, `on-action`, `highlight`, `highlight-hover`, `on-highlight`, `tag`                              |
| Focus    | `focus`, `focus-inverse`                                                                                                  |
| Status   | `success`/`success-tint`, `danger`/`on-danger`/`danger-tint`/`danger-hover`, `warning`/`warning-tint`, `info`/`info-tint` |

Tailwind utilities follow the names: `bg-canvas`, `text-ink-muted`, `border-line-strong`, and
so on. Tailwind's default palette is reset (`--color-*: initial`), so `bg-blue-500` produces
nothing. The token check reports it.

### Contrast (verified by `npm run check:contrast`)

All 54 text and control pairs pass WCAG AA. The main ones:

| Pair                                       | Ratio | Min |
| ------------------------------------------ | ----- | --- |
| cream on charcoal (body text)              | 15.84 | 4.5 |
| grey on panel (small text in cards)        | 9.11  | 4.5 |
| charcoal on lime (primary button)          | 13.53 | 4.5 |
| lime on charcoal (links, accent text)      | 13.53 | 4.5 |
| soft lime on pill (tags)                   | 13.22 | 4.5 |
| coral on panel (field error)               | 7.38  | 4.5 |
| steel on panel (input border)              | 3.56  | 3.0 |
| focus ring: lime on charcoal (2 px offset) | 13.53 | 3.0 |

**Never use:** slate for text or control borders (1.25:1 on charcoal), or the dark greens for
text (2.1 to 2.3:1).

## 3. Typography

All fonts are self-hosted through Fontsource npm packages under the SIL Open Font License 1.1.
The page makes no request to a font CDN, and `check:a11y` confirms there are no external requests.

| Role                           | Family                                   | Token / utility                                                |
| ------------------------------ | ---------------------------------------- | -------------------------------------------------------------- |
| Headings, display, card titles | Source Serif 4 (variable, optical sizes) | `--font-serif` / `font-serif`                                  |
| Body, UI, labels               | IBM Plex Sans (variable)                 | `--font-sans` / `font-sans` (default)                          |
| Dates, IDs, code               | IBM Plex Mono 400/500                    | `--font-mono` / `font-mono` (`<time>` and `<code>` by default) |

Scale (rem, follows the visitor's browser font size):

| Utility     | Size | Use                           |
| ----------- | ---- | ----------------------------- |
| `text-5xl`  | 52   | Hero (large screens)          |
| `text-4xl`  | 40   | Hero (mobile), major headings |
| `text-3xl`  | 32   | Page title                    |
| `text-2xl`  | 24   | Section heading               |
| `text-xl`   | 20   | Card title                    |
| `text-lg`   | 18   | Lead paragraph                |
| `text-base` | 16   | Body (line height 1.625)      |
| `text-sm`   | 14   | Metadata, labels, hints       |
| `text-xs`   | 12   | Badges, fine print only       |

Headings (`h1`–`h4`) get serif, cream, weight 600, tight tracking and balanced wrapping
automatically. Keep body text under `max-w-prose` (40 rem) for comfortable reading.

## 4. Space, size, shape

- **Spacing:** Tailwind's 4 px unit (`--spacing: 0.25rem`). Use even steps for layout (8, 16,
  24, 32, 48 px). Page bodies use `py-12`/`md:py-16`, home sections `py-20`. Cards use `p-6`.
- **Touch targets:** buttons and inputs are at least 44 px high (`min-h-11`), and icon buttons are
  44 × 44.
- **Radii:** `rounded-sm` 4, `rounded-md` 6, `rounded-lg` 10 (buttons, inputs),
  `rounded-xl` 16 (cards, alerts, panels), `rounded-2xl` 24 (hero panels, dialogs),
  `rounded-full` (badges, pills, dots).
- **Borders:** 1 px. Alerts add a 4 px leading edge.
- **Shadows** (black on the dark page; the glow is lime): `shadow-raised` (inputs, secondary buttons),
  `shadow-card` (every card at rest), `shadow-lift` (a card on hover, the filter panel),
  `shadow-float` (glass panels on dark bands), `shadow-glow` (lime: focused search field,
  accent button on hover), `shadow-overlay` (dialogs).
- **Translucent brand colours** (`lime-glow`, `lime-haze`, `lime-line`, `green-glow`, `grey-haze`,
  `hairline`, `glass`, `glass-light`, `cream-sheen`, `cream-line`, `shade`): decoration only (glows, glass, hairlines on dark
  bands), never a text colour, so contrast is always measured on solid tokens.

## 4a. Depth and motion (redesign before T16)

All in `src/styles/effects.css`, built from tokens, CSS only (no WebGL library: the first view
stays small on slow connections).

| Class                         | What it does                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `surface-hero`                | Charcoal band lit by a green glow (glow-green to deep-green), with faint circuit lines. Every page header and the footer |
| `glass`                       | Frosted slate panel with a grey hairline, on dark bands                                                                  |
| `eyebrow`                     | Small uppercase pill with a lime dot                                                                                     |
| `card-3d`                     | Lifts 6 px and tilts 2° towards the visitor on hover or focus, with `shadow-lift`                                        |
| `tile-3d`                     | Slate-to-panel icon block with a lit top edge; turns in 3D when its card is hovered                                      |
| `brand-stripe`                | 3 px panel → slate → lime stripe along a card's top                                                                      |
| `scene-3d`                    | Perspective for a 3D scene (home hero console, call-to-action rings)                                                     |
| `numeral-3d`                  | Layered 404 numerals                                                                                                     |
| `rise`, `rise-fade`, `reveal` | Entrances: on load (`rise`), and as a section scrolls into view (`reveal`, scroll-driven, CSS only)                      |

Showcase pieces (`src/styles/showcase.css`, same rules):

| Class                                                                                                                                                     | What it does                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stage`, `float-chip`, `deck-*`, `chat-*`, `flow-*`, `agent-*`, `orbit-*`, `scene-tilt`, `header-fact`                                                    | Hero and header scenes (components/illustrations/ProductScenes.jsx), fed by live records: home record deck that cycles front to back, Assistant conversation, How it works zig-zag flow with flowing lime lines and depth, About category orbit around the mark; drifting chips; key-point pills under page leads |
| `status-meter`, `status-table`, `part-card`, `part-num`, `part-icon`, `check-flow`, `check-step`, `check-num`, `check-body`, `legend-panel`, `legend-row` | How it works body: status summary and card-row table, four parts on a dark band with outlined numerals, check steps on a rail, eligibility legend on a paper panel                                                                                                                                                |
| `use-steps`, `use-mark`, `chat-shell`, `chat-status`, `chat-setup`, `chat-stage`, `know`, `know-grid`, `know-col`, `know-title`, `know-facts`             | Assistant page, chat first: three steps that follow the assistant state (current lime, done soft lime), one card with a quiet status row and the runtime, the privacy line, then "Good to know" in plain columns                                                                                                  |
| `footer-*`                                                                                                                                                | Site footer: principle pillars with icons, icon links with a sliding arrow, smooth back-to-top button                                                                                                                                                                                                             |
| `feature-*`                                                                                                                                               | Featured opportunities (`OpportunityFeatureCard`): dark cover with index numeral, labelled facts                                                                                                                                                                                                                  |
| `pipeline-*`                                                                                                                                              | Home agent steps: a hairline rail with one travelling light; each node lights up as it passes                                                                                                                                                                                                                     |
| `header-art`, `art-*`, `stop-*`                                                                                                                           | Page-header illustrations (`components/illustrations/HeaderArt.jsx`), SVG in tokens, tilt with the pointer                                                                                                                                                                                                        |
| `story-*`                                                                                                                                                 | About page: connected vertical flowchart, cards alternating left and right of a central rail                                                                                                                                                                                                                      |

Rules: text never animates its opacity (it is readable in every frame and contrast checks see
the final colours); only decorative layers fade. Pointer and scroll effects exist only under
`prefers-reduced-motion: no-preference` and on fine pointers; `base.css` stops the rest for
visitors who ask for reduced motion. The sticky header is solid charcoal, so its text keeps full
contrast over whatever scrolls under it. Class names avoid Tailwind colour prefixes (`bg-`,
`text-`, `accent-`, …) so `check:tokens` does not read them as colours.

- **Widths:** `max-w-content` 72 rem (pages), `max-w-prose` 40 rem (reading).

## 5. Breakpoints (mobile first)

| Name   | Min width | Typical device              |
| ------ | --------- | --------------------------- |
| (base) | 0         | phones                      |
| `sm`   | 640 px    | large phones                |
| `md`   | 768 px    | tablets: navigation expands |
| `lg`   | 1024 px   | laptops                     |
| `xl`   | 1280 px   | desktops                    |

## 6. Primitives

| Component                                   | File                 | Notes                                                                                                                                                                                                      |
| ------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                    | `ui/Button.jsx`      | Variants `primary`, `accent` (one per view), `secondary`, `ghost`, `danger`. Sizes `sm`/`md`/`lg`. `loading` shows a spinner, sets `aria-busy` and disables. `icon` takes a lucide icon, marked decorative |
| `buttonClasses()`                           | `ui/buttonStyles.js` | The same look for links (router links in T6)                                                                                                                                                               |
| `TextField`, `SelectField`, `TextAreaField` | `ui/Field.jsx`       | Visible label, hint and error, all tied with `aria-describedby`. `aria-invalid`. The error has an icon and text. Required fields are marked for screen readers                                             |
| `Card`                                      | `ui/Card.jsx`        | `as="article"` for items. `shadow-card` at rest, `raised` uses `shadow-lift`, `lift` adds the 3D hover                                                                                                     |
| `Badge`                                     | `ui/Badge.jsx`       | Tones `neutral`, `success`, `warning`, `danger`, `info`, `accent`. The label carries the meaning                                                                                                           |
| `Alert`                                     | `ui/Alert.jsx`       | `success`, `error` (role=alert), `warning`, `info` (role=status). Each has an icon, title and optional action                                                                                              |
| `Spinner`, `Skeleton`                       | `ui/Spinner.jsx`     | Spinner announces with role=status. Skeleton is aria-hidden                                                                                                                                                |
| `EmptyState`                                | `ui/EmptyState.jsx`  | Says why the list is empty and offers the next step                                                                                                                                                        |
| `Modal`                                     | `ui/Modal.jsx`       | Native `<dialog>`. Focus goes to the heading on open (a stray Enter cannot confirm). Escape closes it. Focus returns to the trigger                                                                        |
| `NavBar`                                    | `ui/NavBar.jsx`      | Dark band with a skip link and `aria-current`. Below `md` it becomes a disclosure menu (`aria-expanded`/`aria-controls`). `renderLink` is for the router                                                   |
| `Logo`, `LogoMark`                          | `brand/Logo.jsx`     | The wordmark is real text. The mark is decorative unless given a title                                                                                                                                     |

### States

| State    | How                                                                              |
| -------- | -------------------------------------------------------------------------------- |
| Loading  | `Spinner` with a label, and `Skeleton` blocks. `Button loading`                  |
| Empty    | `EmptyState`                                                                     |
| Disabled | Native `disabled`: sunken fill, muted text, not-allowed cursor                   |
| Success  | `Alert tone="success"`, `Badge tone="success"`                                   |
| Error    | `Alert tone="error"` (announced), field `error` prop, `Badge tone="danger"`      |
| Focus    | One global `:focus-visible` style: 2 px lime outline, offset 2, on every surface |

## 7. Logo: Waypoint

A path rises from a starting node, through a connecting node, to a destination. The mark is lime and the destination soft lime:

- **discovery:** the path
- **connection:** the linked nodes, a nod to the agent network
- **growth:** the path climbs
- **opportunity:** the destination point

It is drawn on a 32 px grid with round caps. It uses no flags or national symbols, and copies no
existing mark.

| Asset                                | Use                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| `public/favicon.svg`                 | Browser tab: lime mark on a charcoal rounded square                             |
| `public/brand/logo-mark.svg`         | Mark for light backgrounds (charcoal path, lime node)                           |
| `public/brand/logo-mark-inverse.svg` | Mark for dark backgrounds (lime)                                                |
| `Logo` component                     | Header and footer: mark + serif wordmark "Somali Opportunity" + "NETWORK" label |

Evidence: `docs/screenshots/t2-logo-sheet.png` (16, 32, 64 and 128 px, light and dark). A
raster social image is planned for T16.

## 8. Themes: dark (default) and light

A sun/moon button in the header (`components/layout/ThemeToggle.jsx`, a toggle button named
"Light theme" with `aria-pressed`) switches themes. The choice is kept in this browser only
(`localStorage` key `son:theme:v1`, `src/services/themePreference.js`, synced across tabs);
`public/theme-init.js` applies it before the first paint, so there is no dark flash.

- **Dark** (default): the values in `@theme`.
- **Light**: `:root[data-theme="light"]` in `tokens.css` redefines the semantic layer
  (cream page, snow cards, charcoal text, `lime-ink` `#3F6B00` for accent text, charcoal
  links and primary buttons; lime stays the call-to-action fill), the translucent depth
  tokens (hairline, glass, shade, lime haze) and the shadows.
- **Everything follows the theme**, the bands included: in light the header is frosted snow,
  page headers and the hero are cream lit by a lime wash with grey circuit lines
  (`effects.css`), and the footer sits on mist. The logo turns charcoal with a lime
  destination (`--color-logo`, `--color-logo-dot`); a gradient phrase uses `lime-ink`.
- Scene styles (`showcase.css`, `effects.css`) use `surface`, `surface-raised`, `sunken` and
  `ink-accent`, never the brand names `panel`/`slate`/`pill` or lime as a text colour, so
  cards, tiles and drawings change with the theme. Lime remains a fill only.
- `npm run check:contrast` checks every pair in both themes; `check:a11y <url> --light`
  runs the browser checks on the light theme.

### Dark site details

The site is dark by design since Brand 3: the semantic layer points at the dark brand colours,
and `base.css` sets `color-scheme: dark` so native controls and scrollbars follow. Components
did not change, because they use semantic tokens. The official runtime's chat ships light
colours and white text on its primary colour; `src/styles/assistant.css` ("dark runtime")
overrides them from the page, without editing `public/runtime/`.

### 8a. Light mode v2 (Brand 3 light, approved 2026-12-24)

| Colour     | Hex       | Use                                                        |
| ---------- | --------- | ---------------------------------------------------------- |
| Cream      | `#F4F5F0` | page background                                            |
| Charcoal   | `#111C1F` | text, dark buttons, the dark stages                        |
| Neon Lime  | `#B3F81E` | word highlight, card buttons (Save), lime text on charcoal |
| White      | `#FFFFFF` | cards, search bar, pills, header                           |
| Light Grey | `#E3E7DD` | borders                                                    |
| Grey       | `#5C6669` | small text                                                 |
| Deep Lime  | `#3A6B00` | link and button hover                                      |
| Dot Ring   | `#E8F7C4` | faint orbit on the dark stage                              |

- **Rule:** Neon Lime is never text on a light surface. It is a highlight behind charcoal text
  ("Unlock Potential.", `.hero-mark`, `.ink-gradient`), a fill with charcoal text, or text on
  charcoal.
- **Dark stages** (`.stage-dark`, a token block in `tokens.css`): the home hero stage, the agents
  band, the closing calls to action, the assistant's agent box and the footer. Inside one every
  semantic token takes its dark value, so it looks exactly like the dark theme and the dark
  contrast pass covers it.
- **Card buttons:** Save is lime with charcoal text; Saved is charcoal with lime text
  (`.save-button`).
- `src/styles/light.css` holds these rules, unlayered and last, so they win over the component
  layer. Dark mode is unchanged.

## 9. Extending the system

1. Need a new colour? First check whether a semantic token already fits. If not, add a brand or
   supporting tone, map a semantic token to it in `tokens.css`, and add every new text or
   background pair to `scripts/check-contrast.mjs`.
2. New primitive: put it in `src/components/ui/`, export it from `index.js`, use semantic
   utilities only, give it a visible focus style (inherited) and real semantics, and add it to the
   reference sheet.
3. Run `npm run check:tokens`, `npm run check:contrast`, `npm run build`, then
   `npm run check:a11y -- <url>` against the served build.

## 10. Checks

| Command                                           | What it proves                                                                                                                                                                                                                                |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check:contrast`                          | Every pair the system uses meets WCAG AA                                                                                                                                                                                                      |
| `npm run check:tokens`                            | `src/` has no raw colours, no arbitrary colour utilities and no unknown colour names. The built CSS has no Tailwind default palette                                                                                                           |
| `npm run check:a11y -- <url> [--screenshots dir]` | axe-core (WCAG 2.0/2.1/2.2 A+AA, best practice) on desktop, mobile, mobile menu and open dialog. Every Tab stop shows a 2 px+ outline. Dialog focus is handled. Fonts loaded. No external requests. No console errors. No horizontal overflow |

Automated checks cannot prove full accessibility. A screen reader pass (NVDA or VoiceOver) is
planned in T13.
