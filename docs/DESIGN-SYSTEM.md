# Design system

The look is "crystal-clear fintech" — inspired by Mercury and Apple: a calm
off-white canvas, one restrained accent, generous space, and a single travelling
card. Everything is driven by CSS custom properties defined in
[`src/styles/global.css`](../src/styles/global.css) under `:root`. Use the tokens —
don't hand-pick values.

## Color

Three background tones, two ink tones, one accent. The page background and ink are
**animated on scroll** (see [ARCHITECTURE](ARCHITECTURE.md#2-animated-page-background));
the values below are the resting stops.

| Token         | Value                       | Use                                            |
| ------------- | --------------------------- | ---------------------------------------------- |
| `--bg`        | `#f6f5f2` (warm off-white)  | page background — **animated**                 |
| `--bg-dark`   | `#171621` (navy)            | dark zones (hero + CTA)                         |
| `--surface`   | `#fcfcfd` (near-white)      | the brighter "flow" zone + panel surfaces      |
| `--text`      | `#292a24` (near-black ink)  | body text on light — **animated**              |
| `--text-dark` | `#ededf3` (light ink)       | body text on dark                              |
| `--muted`     | `rgba(41,42,36,.56)`        | secondary text — **animated**                  |
| `--border`    | `rgba(41,42,36,.1)`         | hairlines — **animated**                        |
| `--hover`     | `rgba(125,125,140,.14)`     | hover fill — translucent so it works on any zone |
| `--accent`    | **`#5266EB`** (blue-violet) | the one accent: logo, CTAs, links, eyebrows    |

**Accent rule:** `#5266EB` is the *only* accent. The logo mark, the primary
buttons, the eyebrow dots, badges, dropdown links, and every hover/active text
state all resolve to `var(--accent)`. Never introduce a second accent color.

The three backgrounds run in a fixed sequence down the page:
`#171621` (hero) → `#f6f5f2` (flow start) → `#fcfcfd` (flow) → `#171621` (CTA).

## Radius

The radius scale is derived from the logo mark (an `8px` round on a `28px`
square). It replaced the old pill (`999px`) buttons — everything is now the same
rounded-rect family.

| Token         | Value  | Use                                     |
| ------------- | ------ | --------------------------------------- |
| `--radius-sm` | `8px`  | logo mark, small chips, dropdown items  |
| `--radius`    | `12px` | buttons, hover pills, badges, nav links |
| `--radius-lg` | `16px` | larger panels                           |

The SVG credit card keeps its own larger radius (`22px` on a `384`-wide artwork)
because it represents a physical card.

## Spacing & layout

Follows Refactoring UI's "establish a system" advice — values come from a small
set, not arbitrary pixels.

- `--section-pad-x: clamp(1.5rem, 6vw, 6rem)` — horizontal page padding.
- `--section-pad-y: clamp(4rem, 12vh, 8rem)` — vertical section rhythm.
- `--max-w: 1280px` — **content never spans wider than this.** Applied to
  sections, the navbar, and the dropdown inner via the centering trick:

  ```css
  padding-inline: max(var(--section-pad-x), calc((100% - var(--max-w)) / 2));
  ```

  Below ~1470px the edge padding wins; above it, content caps at 1280px and
  centers. Full-bleed elements (the navbar backdrop, the dropdown bar) still span
  edge-to-edge — only their *content* is capped.

## Typography

- `--font-sans: "Inter", system-ui, …` — all UI and headings.
- `--font-mono: "JetBrains Mono", …` — eyebrows, badges, card number, labels.
- Headings use `font-weight: 600`, tight tracking (`-0.02em`), `line-height: 1.05`.
- Hierarchy is built with **weight and color**, not just size (per Refactoring UI):
  body copy uses `--muted`, labels are mono + uppercase + small.

## Components

- **Buttons** (`.btn`): `--radius`, `font-weight: 500`.
  - `.btn-primary` — solid `--accent`, white text. The one true primary action.
  - `.btn-ghost` — bordered, hover border → accent. Secondary actions.
  - `.btn-sm` — the navbar CTA; compacts further below 600px.
- **Arrow** (`.cta_arrow`): a small inline SVG that nudges `translateX(3px)` on
  hover. Lives in every CTA and link affordance (Sign in, Contact sales, "Talk to
  sales", dropdown items).
- **Hover affordance:** interactive nav items share the button's rounded shape and
  reveal a subtle `--hover` fill. Dropdown *submenu* items are the exception — they
  change **text → accent + reveal an arrow only**, with no background change.
- **Badges / eyebrows:** mono, uppercase, accent-colored.

See [ARCHITECTURE](ARCHITECTURE.md) for the navbar, dropdown, and card behaviour.
