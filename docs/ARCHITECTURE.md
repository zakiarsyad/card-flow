# Architecture

The site is one Astro page ([`src/pages/index.astro`](../src/pages/index.astro))
with a single client script, [`src/scripts/animations.ts`](../src/scripts/animations.ts),
that wires up every scroll behaviour. There is no UI framework and no runtime
WebGL.

## Page shape

```
<body>
  <div class="page">
    <Header />        fixed navbar (logo, dropdowns, CTAs)
    <CardStage />     the persistent SVG card (position: fixed)
    <main class="page-main">
      <Hero> <Parties> <Tokenization> <Authentication>
      <Authorization> <Capture> <Settlement> <Cta>
    </main>
  </div>
</body>
```

Each `<section>` is `min-height: 100vh`. The eight section ids — `hero`, `parties`,
`tokenization`, `authentication`, `authorization`, `capture`, `settlement`, `cta` —
are the backbone: the background flow and the card travel both key off them, in
this order.

## The animation entry point

`initAnimations()` (called on `DOMContentLoaded`) runs, in order:

1. `initSmoothScroll()` — boots **Lenis** and drives it from GSAP's ticker, so
   GSAP and Lenis share one clock. Exposes the instance as `window.__lenis` (handy
   for programmatic scrolling / testing).
2. `initHeroAnimation()` — the one-time intro timeline (eyebrow, title, subtitle,
   buttons, card fade-in).
3. `initNavbar()` — toggles `.is-scrolled` on the navbar past 8px of scroll.
4. `initSectionReveals()` — per-section fade-up reveals (see note below).
5. `initBackgroundFlow()` — the animated page background + ink.
6. `initCardPoseTravel()` — moves the card across the viewport per section.

> **Gotcha — section reveals are scoped per section.** A single `gsap.from()` over
> a global selector (e.g. `.section_split_copy > *`) matches elements in *all five*
> step sections; GSAP's auto-overwrite then lets only the last ScrollTrigger win,
> leaving the rest stuck at `opacity: 0`. `initSectionReveals()` therefore queries
> targets **within each section element** before animating. Keep it that way.

## 1. Smooth scroll (Lenis)

Lenis owns the scroll position and re-drives native scroll each frame. Setting
`window.scrollTo` fights it — to move programmatically, use
`window.__lenis.scrollTo(y, { immediate: true, force: true })`.

## 2. Animated page background

`initBackgroundFlow()` makes the **whole page** crossfade between the three
background tones as you scroll — Mercury-style, with no seam between sections.

- Every `<section>` is `background: transparent`; the color you see lives on
  `<body>` via `--bg`.
- A single scrubbed `ScrollTrigger` interpolates `--bg`, `--text`, `--muted`,
  `--border`, and `--card-shadow-a` between keyframe **stops** keyed to section
  offsets, using `gsap.utils.interpolate` on `rgb()/rgba()` strings (and a number
  for the shadow alpha).
- `--card-shadow-a` is the card's drop-shadow strength: `0.32` on light zones (it
  grounds the card) and `0` on the dark zones, where the shadow otherwise reads as
  faint halo outlines behind the card.
- The sequence is **dark → off-white → near-white → dark**. Ink flips with it
  (light on the two dark ends), so text stays legible throughout.
- Transitions are **snappy, not gradual**: each crossfade is compressed into a
  short window (`half = 16% of viewport`) centered on a section boundary, with long
  flat "hold" zones between — it reads like a quick light/dark mode switch.

To re-tune: edit the `stops` array and the `half` / `m1` / `m2` / `m3` boundaries
in `initBackgroundFlow()`.

## 3. The card

A persistent **SVG/CSS** card ([`CardStage.astro`](../src/components/CardStage.astro)),
fixed at the viewport center, that travels and scales across sections.

- **Markup:** an inline SVG — gradient face (`#5266EB → #7C3AED → #DB2777`), gloss,
  contactless mark (same arcs as the logo), chip, masked number, and Cardflow
  branding. Fully on-brand and pixel-crisp.
- **Travel:** `initCardPoseTravel()` tweens the `.card-stage` box across the
  viewport via one scrubbed timeline of `stageKeyframes` (`xPercent` / `yPercent` /
  `scale`). `xPercent`/`yPercent` are percentages of the box's **own size**, so
  large negatives push it into the left column.
- **Size:** the box is `min(40vw, 42vh, 520px)`; per-section `scale` stays in a
  tight `0.78–1.0` band so the card never visibly jumps in size.
- **Tilt/float:** a CSS `cardFloat` keyframe gives a subtle 2.5D `rotateY/X/Z` +
  bob via `perspective` on `.card_inner`. It **never flips**. Respects
  `prefers-reduced-motion`.

> **History:** the card used to be a Three.js render of a branded `.glb`. It was
> fully replaced by this SVG card; `scene3d.ts`, the `.glb` models, and the
> `three` dependency have all been removed. There is no WebGL in the project.

## 4. Navbar & dropdowns

[`Header.astro`](../src/components/Header.astro) + the `.navbar*` styles.

- **Transparent at top, backdrop on scroll.** The backdrop + hairline live on a
  `.navbar::before` pseudo-layer. Its *color* tracks `var(--bg)` instantly (no
  transition, so it always matches the animated page), while only its **opacity**
  fades in when `.is-scrolled` is set — so the bar appears smoothly without ever
  lagging the page color.
- **Text** uses `var(--text)`, so the navbar ink always matches the page.
- **Mega-menu dropdowns** are full-bleed bars (`left: 0; right: 0` off the navbar),
  with content capped to `--max-w`. An invisible `::before` **bridge** spans the
  navbar's bottom padding so moving the cursor from a trigger into the panel never
  crosses a hover dead-zone. Opens on `:hover` and `:focus-within`.

## Testing notes

The dev server runs on `localhost:4321`. When driving the page programmatically
(e.g. via chrome-devtools), remember Lenis owns scroll: use `window.__lenis.scrollTo`
and expect a brief settle. `:focus-within`/`:hover` states drop when the page loses
focus, so verify dropdown/hover visuals by reading computed styles or by forcing
state, not by relying on a screenshot taken after a focus change.
