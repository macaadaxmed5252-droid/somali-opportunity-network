# Design system

Somali Opportunity Network should feel calm, trustworthy and editorial, like a good university
guide. It should not look like an AI dashboard. Forest and ivory carry the brand. Amber marks
what matters. A serif voice gives the headings authority.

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

### Approved brand palette

| Token      | Hex       | Role                                                                        |
| ---------- | --------- | --------------------------------------------------------------------------- |
| `forest`   | `#172F29` | Primary: dark bands, primary buttons, headings, focus ring                  |
| `pine`     | `#244A3D` | Secondary: hovers, raised elements on dark bands, success                   |
| `amber`    | `#D8A66B` | Accent: call to action fill, logo destination, accent text **on dark only** |
| `ivory`    | `#F5F0E6` | Page background, text on dark                                               |
| `charcoal` | `#353C38` | Body text                                                                   |
| `sage`     | `#A9B9A9` | Decorative lines, secondary text **on dark only**                           |

### Supporting tones (added for accessibility)

The approved palette cannot meet WCAG in some places. Amber on ivory is **1.93:1** and sage on
ivory is **1.81:1**, so neither can be used for text on light backgrounds. Sage is also too faint
for input borders (WCAG 1.4.11 needs 3:1). These tones fill the gaps. Each one stays in the
family of a brand colour.

| Token                                           | Hex                                        | Why it exists                                                 |
| ----------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------- |
| `amber-ink`                                     | `#8A5A1C`                                  | Amber hue usable as text on light (5.19:1 on ivory)           |
| `sage-ink`                                      | `#5E6F62`                                  | Muted text on light (4.71:1 on ivory)                         |
| `sage-strong`                                   | `#6F7F73`                                  | Input and checkbox borders (3.73:1 on ivory, 3.99:1 on paper) |
| `paper`                                         | `#FBF8F2`                                  | Raised surfaces: cards, inputs, dialogs                       |
| `parchment`                                     | `#EDE6D8`                                  | Sunken surfaces: wells, skeletons, disabled                   |
| `amber-soft`                                    | `#E2B781`                                  | Accent button hover                                           |
| `brick` / `brick-deep`                          | `#9B2C2C` / `#7A2222`                      | Error and destructive, and its hover                          |
| `moss-tint`, `brick-tint`, `amber-tint`, `mist` | `#E2EBE2`, `#F7E1DC`, `#F5E6CC`, `#E4E9E6` | Status backgrounds                                            |

### Semantic tokens (use these in components)

| Group    | Tokens                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------- |
| Surfaces | `canvas`, `surface`, `sunken`, `inverse`, `inverse-raised`                                                    |
| Text     | `ink`, `ink-strong`, `ink-muted`, `ink-accent`, `ink-inverse`, `ink-inverse-muted`, `ink-inverse-accent`      |
| Lines    | `line` (decorative), `line-strong` (controls)                                                                 |
| Actions  | `action`, `action-hover`, `on-action`, `highlight`, `highlight-hover`, `on-highlight`                         |
| Focus    | `focus`, `focus-inverse`                                                                                      |
| Status   | `success`/`success-tint`, `danger`/`danger-tint`/`danger-hover`, `warning`/`warning-tint`, `info`/`info-tint` |

Tailwind utilities follow the names: `bg-canvas`, `text-ink-muted`, `border-line-strong`, and
so on. Tailwind's default palette is reset (`--color-*: initial`), so `bg-blue-500` produces
nothing. The token check reports it.

### Contrast (verified by `npm run check:contrast`)

All **42** pairs used by the system pass. Some of them:

| Pair                                          | Ratio        | Need |
| --------------------------------------------- | ------------ | ---- |
| ink on canvas                                 | 9.97         | 4.5  |
| ink-muted on canvas / surface                 | 4.71 / 5.05  | 4.5  |
| ink-accent on canvas                          | 5.19         | 4.5  |
| ivory on forest (primary button, dark band)   | 12.53        | 4.5  |
| forest on amber (accent button)               | 6.50         | 4.5  |
| amber on forest (accent text on dark band)    | 6.50         | 4.5  |
| sage on forest (secondary text on dark band)  | 6.91         | 4.5  |
| warning text on warning tint                  | 4.80         | 4.5  |
| line-strong on surface (input border)         | 3.99         | 3.0  |
| focus ring: forest on ivory / amber on forest | 12.53 / 6.50 | 3.0  |

**Never use:** amber for text on light (1.93), or sage for text or control borders on light (1.81).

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

Headings (`h1`–`h4`) get serif, forest, weight 600, tight tracking and balanced wrapping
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
- **Shadows** (all tinted with forest or amber): `shadow-raised` (inputs, secondary buttons),
  `shadow-card` (every card at rest), `shadow-lift` (a card on hover, the filter panel),
  `shadow-float` (glass panels on dark bands), `shadow-glow` (amber: focused search field,
  accent button on hover), `shadow-overlay` (dialogs).
- **Translucent brand colours** (`amber-glow`, `amber-haze`, `pine-glow`, `sage-haze`,
  `sage-hairline`, `glass`, `glass-light`): decoration only (glows, glass, hairlines on dark
  bands), never a text colour, so contrast is always measured on solid tokens.

## 4a. Depth and motion (redesign before T16)

All in `src/styles/effects.css`, built from tokens, CSS only (no WebGL library: the first view
stays small on slow connections).

| Class                         | What it does                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| `surface-hero`                | Dark forest band with pine light, a faint grid and a slow amber aurora. Every page header and the footer |
| `glass`                       | Frosted pine panel with a sage hairline, on dark bands                                                   |
| `eyebrow`                     | Small uppercase pill with an amber dot                                                                   |
| `card-3d`                     | Lifts 6 px and tilts 2° towards the visitor on hover or focus, with `shadow-lift`                        |
| `tile-3d`                     | Pine-to-forest icon block with a lit top edge; turns in 3D when its card is hovered                      |
| `brand-stripe`                | 3 px forest → pine → amber stripe along a card's top                                                     |
| `scene-3d`                    | Perspective for a 3D scene (home hero console, call-to-action rings)                                     |
| `numeral-3d`                  | Layered 404 numerals                                                                                     |
| `rise`, `rise-fade`, `reveal` | Entrances: on load (`rise`), and as a section scrolls into view (`reveal`, scroll-driven, CSS only)      |

Showcase pieces (`src/styles/showcase.css`, same rules):

| Class                                                                                                                                                                | What it does                                                                                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `stage`, `float-chip`, `deck-*`, `chat-*`, `flow-*`, `agent-*`, `orbit-*`, `scene-tilt`, `header-fact`                                                               | Hero and header scenes (components/illustrations/ProductScenes.jsx), fed by live records: home record deck that cycles front to back, Assistant conversation, How it works zig-zag flow with flowing amber lines and depth, About category orbit around the mark; drifting chips; key-point pills under page leads |
| `status-meter`, `status-table`, `part-card`, `part-num`, `part-icon`, `check-flow`, `check-step`, `check-num`, `check-body`, `legend-panel`, `legend-row`            | How it works body: status summary and card-row table, four parts on a dark band with outlined numerals, check steps on a rail, eligibility legend on a paper panel                                                                                                                                                 |
| `workspace`, `ws-chrome`, `ws-side`, `ws-block`, `ws-label`, `ws-setup`, `ws-steps`, `ws-stats`, `ws-main`, `ws-foot`, `hood`, `hood-col`, `hood-flow`, `hood-facts` | Assistant page: one app window rising out of the header (sidebar with status, setup checklist that checks off when connected, limits; the runtime in the main area; privacy line as the footer), then "under the hood" in plain type                                                                               |
| `footer-*`                                                                                                                                                           | Site footer: principle pillars with icons, icon links with a sliding arrow, smooth back-to-top button                                                                                                                                                                                                              |
| `feature-*`                                                                                                                                                          | Featured opportunities (`OpportunityFeatureCard`): dark cover with index numeral, labelled facts                                                                                                                                                                                                                   |
| `pipeline-*`                                                                                                                                                         | Home agent steps: a hairline rail with one travelling light; each node lights up as it passes                                                                                                                                                                                                                      |
| `header-art`, `art-*`, `stop-*`                                                                                                                                      | Page-header illustrations (`components/illustrations/HeaderArt.jsx`), SVG in tokens, tilt with the pointer                                                                                                                                                                                                         |
| `story-*`                                                                                                                                                            | About page: connected vertical flowchart, cards alternating left and right of a central rail                                                                                                                                                                                                                       |

Rules: text never animates its opacity (it is readable in every frame and contrast checks see
the final colours); only decorative layers fade. Pointer and scroll effects exist only under
`prefers-reduced-motion: no-preference` and on fine pointers; `base.css` stops the rest for
visitors who ask for reduced motion. The sticky header is solid forest, so its text keeps full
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

| State    | How                                                                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------------------- |
| Loading  | `Spinner` with a label, and `Skeleton` blocks. `Button loading`                                                      |
| Empty    | `EmptyState`                                                                                                         |
| Disabled | Native `disabled`: sunken fill, muted text, not-allowed cursor                                                       |
| Success  | `Alert tone="success"`, `Badge tone="success"`                                                                       |
| Error    | `Alert tone="error"` (announced), field `error` prop, `Badge tone="danger"`                                          |
| Focus    | One global `:focus-visible` style: 2 px forest outline, offset 2. On dark bands (`.on-inverse`) it switches to amber |

## 7. Logo: Waypoint

A path rises from a starting node, through a connecting node, to an amber destination:

- **discovery:** the path
- **connection:** the linked nodes, a nod to the agent network
- **growth:** the path climbs
- **opportunity:** the amber point

It is drawn on a 32 px grid with round caps. It uses no flags or national symbols, and copies no
existing mark.

| Asset                                | Use                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| `public/favicon.svg`                 | Browser tab: mark on a forest rounded square                                    |
| `public/brand/logo-mark.svg`         | Mark for light backgrounds (amber node with forest outline)                     |
| `public/brand/logo-mark-inverse.svg` | Mark for dark backgrounds                                                       |
| `Logo` component                     | Header and footer: mark + serif wordmark "Somali Opportunity" + "NETWORK" label |

Evidence: `docs/screenshots/t2-logo-sheet.png` (16, 32, 64 and 128 px, light and dark). A
raster social image is planned for T16.

## 8. Dark mode (prepared, not built)

Only the semantic layer changes. A dark theme will redefine `--color-canvas`, `--color-ink`
and the other semantic tokens under `[data-theme="dark"]`. Components need no change, because
they use semantic tokens. `@theme static` makes sure every variable is emitted.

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
