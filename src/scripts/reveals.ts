import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const reduceMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The hero's load-in: copy staggers up, then the card glow fades in. */
export function initHeroAnimation() {
  // The hero copy is hidden pre-JS via `.js` CSS (no flash of paint-then-hide).
  const heroCopy = [".hero_tag", ".hero_title", ".hero_subtitle", ".hero_button_wrapper"];

  if (reduceMotion()) {
    // no entrance choreography — just reveal the copy (the `.js` CSS hid it)
    // and the card stage; no transforms were applied, so opacity is all we need
    gsap.set([...heroCopy, ".card-stage"], { opacity: 1 });
    return;
  }

  // fromTo (not from): the start state must be explicit, because the `.js` CSS
  // already sets opacity:0 and `from` would read that as the *end* value.
  const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

  tl.fromTo(".hero_tag", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6 });
  tl.fromTo(".hero_title", { opacity: 0, yPercent: 40 }, { opacity: 1, yPercent: 0, duration: 0.9 }, "<0.1");
  tl.fromTo(".hero_subtitle", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.7 }, "<0.3");
  tl.fromTo(".hero_button_wrapper", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.7 }, "<0.2");
  // fade in from the CSS-hidden state (opacity:0) — opacity only, never the
  // card's transform here, or it clobbers the pose set by initCardPoseTravel
  // (they share GSAP's transform cache)
  tl.to(".card-stage", { opacity: 1, duration: 1.1, ease: "power3.out" }, "<0.2");
}

/** Per-section content reveal: children rise + fade as the section enters. */
export function initSectionReveals() {
  if (reduceMotion()) return; // content is simply visible, no rise/fade

  const groups: Array<[string, string]> = [
    [".value_section", ".value_logos, .value_statement, .value_card"],
    [".tokenization_section", ".section_split_copy > *"],
    [".authentication_section", ".section_split_copy > *, .section_split_visual"],
    [".authorization_section", ".section_split_copy > *, .section_split_visual"],
    [".capture_section", ".section_split_copy > *, .section_split_visual"],
    [".settlement_section", ".section_split_copy > *, .section_split_visual"],
    [".cta_section", ".cta_content, .cta_footer"],
  ];

  groups.forEach(([section, targets]) => {
    const sectionEl = document.querySelector(section);
    if (!sectionEl) return;
    const elements = sectionEl.querySelectorAll(targets);
    if (!elements.length) return;

    gsap.from(elements, {
      opacity: 0,
      y: 32,
      duration: 0.8,
      ease: "power2.out",
      stagger: 0.08,
      scrollTrigger: {
        trigger: section,
        start: "top 70%",
      },
    });
  });
}
