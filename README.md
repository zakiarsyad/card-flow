# Cardflow

A one-page marketing site for a fictional card-payments infrastructure company —
a portfolio piece showcasing scroll-animation craft. The whole page is one
continuous scroll: a branded SVG card travels across eight sections while the
background crossfades between light and dark zones, walking through the five
stages of a card payment (tokenization → authentication → authorization →
capture → settlement).

Built with **Astro**, **GSAP + ScrollTrigger**, and **Lenis** smooth scroll.
No UI framework, no WebGL.

## Run

```sh
npm install
npm run dev      # dev server at localhost:4321
npm run build    # production build → dist/
npm run preview  # preview the build
```

Requires Node `>= 22.12`.

## Docs

Start with **[SPEC.md](SPEC.md)** — the project contract (objective, structure,
conventions, and boundaries). Deep dives:

- **[docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)** — palette, radius, spacing,
  typography, components.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — page shape, the scroll engine,
  animated background, the SVG card, and the navbar/dropdowns.
