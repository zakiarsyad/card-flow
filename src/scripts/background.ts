import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Animate the whole page background (and text ink) across scroll progress —
 * Mercury-style. The color lives on <body> and every section is transparent,
 * so the crossfade spans the full viewport with no seam between sections.
 *
 * Three tones, two crossfades: warm off-white intro → bright near-white
 * "flow" zone → dark close. Each stop carries a matching ink set so text
 * stays legible as the background inverts.
 */
export function initBackgroundFlow() {
  const body = document.body;
  const pageMain = document.querySelector(".page-main") as HTMLElement;
  if (!pageMain) return;

  type Stop = {
    at: number;
    bg: string;
    text: string;
    muted: string;
    border: string;
    shadow: number; // card drop-shadow alpha
  };

  // rgb()/rgba() form so GSAP interpolates the numeric channels cleanly.
  const light = {
    text: "rgb(41, 42, 36)", // #292a24
    muted: "rgba(41, 42, 36, 0.56)",
    border: "rgba(41, 42, 36, 0.1)",
    shadow: 0.32, // grounding shadow reads well on light
  };
  const dark = {
    text: "rgb(237, 237, 243)", // #ededf3
    muted: "rgba(237, 237, 243, 0.62)",
    border: "rgba(237, 237, 243, 0.14)",
    shadow: 0, // no shadow on dark — it shows as halo lines behind the card
  };
  const offwhite = "rgb(246, 245, 242)"; // #f6f5f2
  const nearwhite = "rgb(252, 252, 253)"; // #fcfcfd
  const navy = "rgb(23, 22, 33)"; // #171621

  // Long flat "hold" zones, then a short snappy crossfade as each boundary
  // section enters — reads like a quick light/dark mode switch, not a slow fade.
  // Rebuilt on every ScrollTrigger refresh so the stops track resizes.
  let stops: Stop[] = [];
  const buildStops = () => {
    const total = pageMain.offsetHeight - window.innerHeight;
    const vh = window.innerHeight;
    const prog = (y: number) => gsap.utils.clamp(0, 1, y / total);
    const top = (id: string) => document.getElementById(id)?.offsetTop ?? 0;

    const m1 = top("tokenization"); // dark → off-white
    const m2 = top("authorization"); // off-white → near-white (page lifts lighter here)
    const m3 = top("cta"); // near-white → dark (lands at the very bottom)

    stops = [
      { at: 0, bg: navy, ...dark }, // dark hero
      { at: prog(m1 - vh * 0.8), bg: navy, ...dark }, // hold dark until tokenization starts entering
      { at: prog(m1 - vh * 0.3), bg: offwhite, ...light }, // lighten as the tokenization text comes on screen
      { at: prog(m2 - vh * 0.8), bg: offwhite, ...light }, // hold off-white until authorization enters
      { at: prog(m2 - vh * 0.3), bg: nearwhite, ...light }, // lift to near-white as authorization comes on screen
      { at: prog(m3 - vh * 0.65), bg: nearwhite, ...light }, // hold near-white until Settlement is leaving the top
      { at: prog(m3 - vh * 0.5), bg: navy, ...dark }, // snap dark fast (switch) as the CTA comes on screen
    ];
  };
  buildStops();
  ScrollTrigger.addEventListener("refresh", buildStops);

  const apply = (p: number) => {
    let i = 0;
    while (i < stops.length - 1 && p > stops[i + 1].at) i++;
    const a = stops[i];
    const b = stops[Math.min(i + 1, stops.length - 1)];
    const span = b.at - a.at || 1;
    const t = gsap.utils.clamp(0, 1, (p - a.at) / span);

    body.style.setProperty("--bg", gsap.utils.interpolate(a.bg, b.bg, t));
    body.style.setProperty("--text", gsap.utils.interpolate(a.text, b.text, t));
    body.style.setProperty("--muted", gsap.utils.interpolate(a.muted, b.muted, t));
    body.style.setProperty("--border", gsap.utils.interpolate(a.border, b.border, t));
    body.style.setProperty("--card-shadow-a", String(gsap.utils.interpolate(a.shadow, b.shadow, t)));
  };

  apply(0);

  ScrollTrigger.create({
    trigger: pageMain,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => apply(self.progress),
  });
}
