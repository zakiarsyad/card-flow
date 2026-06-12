# Cardflow — Project Spec

> **Type:** spec-driven documentation of the **current build**.
> **Status:** source of truth for how Cardflow is structured, styled, and animated.
> Companion deep-dives live in [`docs/`](docs/) — this file is the top-level contract.

---

## 1. Objective

Cardflow is a **single-page marketing site for a fictional card-payments
infrastructure company**. It exists as a **portfolio / demo piece** — a showcase of
design and scroll-animation craft, not a real product.

The narrative: one continuous scroll walks a visitor through the five stages of a
card payment — **tokenization → authentication → authorization → capture →
settlement** — framed by a hero and a closing CTA. A single branded card travels
across the whole page while the background crossfades between light and dark zones.

**Audience of the site:** people evaluating design/front-end craft (recruiters,
peers, clients). **Audience of this repo:** the developer maintaining it.

**Success = the experience feels "crystal-clear fintech"** (Mercury / Apple): calm,
crisp, one restrained accent, buttery scroll, and a card that's unmistakably
*Cardflow's*.

---

## 2. Commands

Run from the project root (Node `>= 22.12`):

| Command           | Action                                   |
| ----------------- | ---------------------------------------- |
| `npm install`     | Install dependencies                     |
| `npm run dev`     | Dev server at `localhost:4321`           |
| `npm run build`   | Production build to `./dist/`            |
| `npm run preview` | Preview the production build             |

No test runner, linter, or formatter is configured (see §5).

---

## 3. Project structure

```text
src/
├── pages/index.astro          # the single page; imports Header, CardStage, 8 sections
├── components/
│   ├── Header.astro           # navbar: logo lockup, mega-menu dropdowns, CTAs
│   ├── CardStage.astro        # persistent SVG card (position: fixed, travels on scroll)
│   └── sections/              # 8 full-height sections, in scroll order:
│       Hero, Parties, Tokenization, Authentication,
│       Authorization, Capture, Settlement, Cta
├── scripts/animations.ts      # ALL scroll behaviour (single entry: initAnimations)
└── styles/global.css          # design tokens (:root) + every component style
public/favicon.svg             # the Cardflow logo mark
docs/
├── DESIGN-SYSTEM.md           # palette, radius, spacing, type, components
└── ARCHITECTURE.md            # page shape, scroll engine, background flow, card, navbar
```

Section ids — `hero, parties, tokenization, authentication, authorization, capture,
settlement, cta` — are the backbone; the background flow and card travel both key
off them in that order.

---

## 4. Design system (summary)

Full reference: [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md). Everything is a CSS
custom property in `global.css` `:root` — **use the tokens, never raw values.**

- **Color — three bg tones, two inks, one accent.** Backgrounds `#f6f5f2`
  (off-white) · `#fcfcfd` (near-white) · `#171621` (navy). Inks `#292a24` (dark) ·
  `#ededf3` (light). **Accent `#5266EB` is the only accent.** `--bg/--text/--muted/
  --border` are **animated on scroll**; `--hover` is a theme-agnostic translucent tint.
- **Radius** — scale derived from the logo (`--radius-sm: 8px`, `--radius: 12px`,
  `--radius-lg: 16px`). No pills; everything is the same rounded-rect family.
- **Layout** — `--max-w: 1280px` caps content width (sections, navbar, dropdown)
  via `padding-inline: max(--section-pad-x, (100% - --max-w)/2)`. Full-bleed bars
  stay edge-to-edge; only content is capped.
- **Type** — Inter (sans) + JetBrains Mono (eyebrows/labels/card). Hierarchy via
  weight + color, not just size.

---

## 5. Code style

- **Vanilla stack:** Astro + TypeScript + plain CSS. No UI framework, no CSS
  framework, no preprocessor.
- **CSS:** one global stylesheet. Class naming is `block_element` /
  `block_element--modifier` (e.g. `.nav_dropdown_link`, `.section_split--reverse`).
  All color/radius/spacing/type go through `:root` tokens.
- **Scroll/animation:** all of it lives in `animations.ts` behind `initAnimations()`.
  Prefer **one scrubbed timeline per property group** over many overlapping tweens
  on the same target (GSAP auto-overwrite will silently drop the losers).
  - ⚠️ Section reveals must be **scoped per section** — a global selector matches
    all step sections and only the last ScrollTrigger survives.
- **Comments:** explain *why* (the non-obvious trick), not *what*. Match the existing
  density — e.g. the hover-bridge and the background-color-vs-opacity notes.
- **Smooth scroll:** Lenis owns the scroll position (exposed as `window.__lenis`).
  Move programmatically with `__lenis.scrollTo(y, { immediate: true, force: true })`.

---

## 6. Testing strategy

Currently **manual / visual** — there is no automated suite.

- **Browser-drive** the dev server (e.g. chrome-devtools MCP) and verify by
  screenshot + reading computed styles.
- **Breakpoints to check:** desktop (≥900px), tablet/mobile fallback (`<900px` hides
  the nav menu, Sign in, and the card stage), and small (`<600px` compacts the CTA).
- **Always confirm the console is clean** (one harmless `504 Outdated Optimize Dep`
  from the Astro dev toolbar is expected and unrelated).
- **Hover/focus caveat:** `:hover`/`:focus-within` drop when the page loses focus, so
  verify dropdown/hover states via computed styles or forced state, not a screenshot
  taken right after a focus change.
- **Reduced motion:** the card animation has a `prefers-reduced-motion` fallback —
  keep new motion guarded the same way.

---

## 7. Boundaries

### Always
- Use `:root` tokens for every color, radius, spacing, and font value.
- Keep `#5266EB` as the single accent, applied consistently (logo, CTAs, links,
  hovers, eyebrows).
- Keep all scroll behaviour in `animations.ts`; scope section reveals per section.
- Keep the card and all card art **original/fictional** (the contactless mark, the
  `CARDFLOW` wordmark, masked digits).
- Verify desktop + mobile + a clean console before calling a change done.

### Ask first
- Changing the **palette or any design token** (color, radius, spacing, type).
- Editing **copy / messaging** (headlines, section text, CTAs).
- Changing **scroll timing, the background flow, or card travel positions**.
- Adding **any new npm dependency**.

### Never
- **Never introduce a second accent color.** `#5266EB` only.
- **Never reintroduce WebGL / Three.js** for the card — it stays SVG/CSS.
- **Never add a UI framework** (React/Vue/Svelte/etc.) or a CSS framework.
- **Never let content exceed `--max-w` (1280px).**
- **Never hardcode** a color/radius/spacing value that a token already covers.
- **Never ship real third-party brand assets** — the card art is all original
  (contactless mark, `CARDFLOW` wordmark, masked digits). Keep it that way.

---

## 8. History

The card was originally a Three.js render of a branded `.glb`. It has been fully
replaced by the SVG card — `src/scripts/scene3d.ts`, the `public/models/*.glb`
files, the `three` / `@types/three` dependencies, and the default `favicon.ico`
have all been removed. There is no WebGL in the project anymore.
