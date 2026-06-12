import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

export function initSmoothScroll() {
  const lenis = new Lenis({
    lerp: 0.1,
    wheelMultiplier: 0.9,
    gestureOrientation: "vertical",
    smoothWheel: true,
  });

  lenis.on("scroll", ScrollTrigger.update);

  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  (window as any).__lenis = lenis;
  return lenis;
}

export function initHeroAnimation() {
  const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

  tl.from(".hero_tag", { opacity: 0, y: 16, duration: 0.6 });
  tl.from(".hero_title", { opacity: 0, yPercent: 40, duration: 0.9 }, "<0.1");
  tl.from(".hero_subtitle", { opacity: 0, y: 16, duration: 0.7 }, "<0.3");
  tl.from(".hero_button_wrapper", { opacity: 0, y: 16, duration: 0.7 }, "<0.2");
  // fade in from the CSS-hidden state (opacity:0) — opacity only, never the
  // card's transform here, or it clobbers the pose set by initCardPoseTravel
  // (they share GSAP's transform cache)
  tl.to(".card-stage", { opacity: 1, duration: 1.1, ease: "power3.out" }, "<0.2");
}

/**
 * This is a demo site: no link or button navigates anywhere. The single
 * exception is the logo, which scrolls back to the top.
 */
export function initInertLinks() {
  document.addEventListener("click", (event) => {
    const el = (event.target as HTMLElement).closest<HTMLElement>("a, button");
    if (!el) return;
    event.preventDefault(); // nothing navigates
    if (el.closest(".navbar_logo")) {
      const lenis = (window as any).__lenis;
      if (lenis) lenis.scrollTo(0);
      else window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}

/** Add a subtle backdrop + hairline to the navbar once past half the hero. */
export function initNavbar() {
  const nav = document.querySelector<HTMLElement>(".navbar");
  if (!nav) return;
  // wait until the hero is half scrolled away, so the bar stays clean over the
  // hero and only gains its backdrop once real content is behind it
  const update = () =>
    nav.classList.toggle("is-scrolled", window.scrollY > window.innerHeight * 0.5);
  update();
  window.addEventListener("scroll", update, { passive: true });

  // Dropdowns are purely hover-driven (plus keyboard focus for a11y). Stop a
  // mouse click from focusing the trigger, which would otherwise lock the menu
  // open (via :focus-within) until you click elsewhere — the "stuck" feeling.
  nav.querySelectorAll<HTMLButtonElement>(".nav_item--menu .nav_link").forEach((btn) => {
    btn.addEventListener("mousedown", (event) => event.preventDefault());
  });
}

/** Cycle the hero's rotating word (easy → secure → fast) with a slot-machine swap. */
export function initHeroRotator() {
  const rotator = document.querySelector<HTMLElement>(".hero_rotator");
  const word = rotator?.querySelector<HTMLElement>(".hero_rotator_word");
  if (!rotator || !word) return;

  const words = ["easy", "secure", "fast"];
  let i = 0;

  // width of a given word, measured by briefly swapping the text
  const widthOf = (text: string) => {
    const prev = word.textContent;
    word.textContent = text;
    const w = word.offsetWidth;
    word.textContent = prev;
    return w;
  };

  gsap.set(rotator, { width: word.offsetWidth });

  // honour reduced motion: keep the first word static, no cycling
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const cycle = () => {
    i = (i + 1) % words.length;
    const next = words[i];

    const tl = gsap.timeline();
    tl.to(rotator, { width: widthOf(next), duration: 0.6, ease: "power3.inOut" }, 0);
    tl.to(word, { yPercent: -100, opacity: 0, duration: 0.28, ease: "power2.in" }, 0);
    tl.add(() => {
      word.textContent = next;
    });
    tl.fromTo(
      word,
      { yPercent: 100, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.34, ease: "power2.out" }
    );
  };

  gsap.delayedCall(2.4, function loop() {
    cycle();
    gsap.delayedCall(2.4, loop);
  });
}

export function initSectionReveals() {
  const groups: Array<[string, string]> = [
    [".value_section", ".value_logos, .value_statement, .value_card"],
    [".tokenization_section", ".section_split_copy > *, .badge-list .badge"],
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

  const total = pageMain.offsetHeight - window.innerHeight;
  const vh = window.innerHeight;
  const prog = (y: number) => gsap.utils.clamp(0, 1, y / total);
  const top = (id: string) => document.getElementById(id)?.offsetTop ?? 0;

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

  // Long flat "hold" zones, then a short snappy crossfade centered on each
  // boundary — reads like a quick light/dark mode switch rather than a slow
  // fade. `half` is half the crossfade window (~a third of a screen total).
  const half = vh * 0.16;
  const m1 = top("tokenization"); // dark → off-white
  const m2 = top("authorization"); // off-white → near-white (page lifts lighter here)
  const m3 = top("cta"); // near-white → dark (lands at the very bottom)

  const stops: Stop[] = [
    { at: 0, bg: navy, ...dark }, // dark hero
    { at: prog(m1 - vh * 0.8), bg: navy, ...dark }, // hold dark until tokenization starts entering
    { at: prog(m1 - vh * 0.3), bg: offwhite, ...light }, // lighten as the tokenization text comes on screen
    { at: prog(m2 - vh * 0.8), bg: offwhite, ...light }, // hold off-white until authorization enters
    { at: prog(m2 - vh * 0.3), bg: nearwhite, ...light }, // lift to near-white as authorization comes on screen
    { at: prog(m3 - vh * 0.65), bg: nearwhite, ...light }, // hold near-white until Settlement is leaving the top
    { at: prog(m3 - vh * 0.5), bg: navy, ...dark }, // snap dark fast (switch) as the CTA comes on screen
  ];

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

/**
 * Move the persistent SVG card across the viewport per section (position +
 * scale only — the subtle 2.5D tilt/float lives in CSS, never a flip).
 */
export function initCardPoseTravel() {
  const stage = document.querySelector<HTMLElement>(".card-stage");
  if (!stage) return;

  // Per-section pose:
  //  x      — horizontal CENTRE of the card, as a fraction of viewport width
  //  scale  — card size
  //  anchor — vertical CENTRE of the card, as a fraction down the SECTION. The
  //           card is glued here and rides the content UP (so it feels parked in
  //           the section) until its centre nears the top, then it hands off.
  // `fixed` poses stay put in the viewport (the hero glow backdrop); the rest are
  // anchored to the section and ride the content up. enterStart/enterEnd override
  // when this pose hands off to the next (vh fractions; see render()).
  type Pose = {
    id: string;
    x: number;
    scale: number;
    anchor: number;
    fixed?: boolean;
    enterStart?: number;
    enterEnd?: number;
  };
  const poses: Pose[] = [
    { id: "hero", x: 0.5, scale: 3.4, anchor: 0.5, fixed: true, enterStart: 0.7, enterEnd: 0.3 },
    { id: "value", x: 0.5, scale: 0.55, anchor: 0.2, enterStart: 1.1, enterEnd: 0.3 },
    { id: "tokenization", x: 0.3, scale: 0.5, anchor: 0.5, enterStart: 0.9, enterEnd: 0.3 },
    { id: "authentication", x: 0.3, scale: 0.56, anchor: 0.5, enterStart: 0.77, enterEnd: 0.15 },
    { id: "authorization", x: 0.7, scale: 0.82, anchor: 0.5, enterStart: 0.62, enterEnd: 0.15 },
    { id: "capture", x: 0.7, scale: 0.72, anchor: 0.5, enterStart: 0.82, enterEnd: 0.15 },
    { id: "settlement", x: 0.3, scale: 0.5, anchor: 0.5, enterStart: 0.78, enterEnd: 0.35 },
    { id: "cta", x: 0.68, scale: 0.95, anchor: 0.5 },
  ];
  const els = poses.map((p) => document.getElementById(p.id) as HTMLElement);

  // Hero "resolve": the card is a big, dim, blurred glow, and only sharpens
  // (blur → 0) + brightens (opacity → 1) in the LATER part of its travel to
  // Value (RESOLVE_DELAY onward) — so it comes into focus AFTER it has shrunk to
  // size, not while still huge. Driven in render() from the hero→value progress.
  const body = document.body;
  const HERO_BLUR = 44; // px, on the scaled-up card
  const HERO_OPACITY = 0.42;
  const RESOLVE_DELAY = 0.6; // start sharpening only after this much of the travel is done

  const pageMain = document.querySelector<HTMLElement>(".page-main")!;

  // Hand-off is tied to the NEXT section entering the viewport (so the card glues
  // to a section as its content appears), and always finishes well before the
  // card reaches the top — so it never slips under the navbar / off the screen.
  const ENTER_START = 0.95; // hand off when the next section's top is this far down the viewport
  const ENTER_END = 0.45; //   ...and finish here (smaller = further up the viewport)

  let stageW = 0;
  let tops: number[] = [];
  let heights: number[] = [];
  let tokCenterX = 0.3; // measured horizontal centre of the checkout (viewport fraction)
  let tokAnchor = 0.4; // measured vertical seat — card hovers just ABOVE the checkout
  let tapProgress = 0; // 0 = floating card, 1 = flat vertical card tapped into the checkout
  let cardStatic = false; // dead still — fixed tilt, no float (Authorization exit + CTA)
  let tiltScale = 1; // scales the float amplitude per section (subtler in Value)
  const valueIdx = poses.findIndex((p) => p.id === "value");
  const tokIdx = poses.findIndex((p) => p.id === "tokenization");
  const checkout = document.querySelector<HTMLElement>(".checkout_site");

  // authentication: the card overlaps the phone's TOP-LEFT corner, with part of
  // it hanging outside the phone (measured from the phone's outline).
  let authCenterX = 0.3;
  let authAnchor = 0.5;
  const authIdx = poses.findIndex((p) => p.id === "authentication");
  const phone = document.querySelector<HTMLElement>(".auth_phone");
  const AUTH_OVERLAP_X = 0.7; // fraction of the card hanging past the phone's LEFT edge
  const AUTH_SEAT_Y = 0.27; // card centre seats this far down the phone (fraction of phone height)
  const cardInner = stage.querySelector<HTMLElement>(".card_inner");
  const card = stage.querySelector<HTMLElement>(".credit_card");

  // authorization: an "Authorized" stamp presses onto the card once it settles.
  const authzIdx = poses.findIndex((p) => p.id === "authorization");
  const stamp = stage.querySelector<HTMLElement>(".approve_stamp");
  const check = stamp?.querySelector<SVGPathElement>(".approve_check") ?? null;
  let stampShown = false;
  if (stamp) gsap.set(stamp, { rotation: -10 }); // the stamp's resting tilt

  // capture: the card overlaps the TOP of the invoice; the total counts up to
  // $49.00 once it settles. Position is measured from the invoice.
  const captureIdx = poses.findIndex((p) => p.id === "capture");
  const captureInvoice = document.querySelector<HTMLElement>(".capture_invoice");
  const captureAmountEl = document.getElementById("captureAmount");
  const captureProxy = { v: 0 };
  let captureDone = false;
  let captureCenterX = 0.7;
  let captureAnchor = 0.5;

  // settlement: the card overlaps the bank tile's top; a coin drops in and the
  // deposited balance counts up to the net payout (net of interchange).
  const settleIdx = poses.findIndex((p) => p.id === "settlement");
  const settleBank = document.querySelector<HTMLElement>(".settlement_bank");
  const settleAmountEl = document.getElementById("settleAmount");
  const settleCoin = settleBank?.querySelector<SVGGElement>(".settle_coin") ?? null;
  const settleProxy = { v: 0 };
  let settleDone = false;
  let settleCenterX = 0.3;
  let settleAnchor = 0.5;
  const SETTLE_OVERLAP_X = 0.55; // fraction of the card hanging past the tile's RIGHT edge
  const SETTLE_SEAT_Y = 0.2; // card centre seats this far down the tile

  // the card bows out after Authorization: it fades as it travels into Capture
  // (its value lifts off), stays hidden through Capture + Settlement, then fades
  // back in for the CTA finale.
  const ctaIdx = poses.findIndex((p) => p.id === "cta");
  let ctaShown = false;
  const ctaBlur = { b: 0 }; // animated 16 → 0 as the CTA card resolves from blur
  const measure = () => {
    stageW = stage.offsetWidth;
    tops = els.map((el) => el.offsetTop);
    heights = els.map((el) => el.offsetHeight);
    if (checkout) {
      const r = checkout.getBoundingClientRect();
      tokCenterX = (r.left + r.width / 2) / window.innerWidth;
      // seat the card above the checkout, its lower edge inserted into the top
      // (overlap conveys the card going "into" the site during tokenization)
      const cardH = stageW * poses[tokIdx].scale; // vertical (rotated) card height
      const cardCenterDoc = r.top + window.scrollY - cardH / 2 + cardH * 0.42;
      tokAnchor = (cardCenterDoc - tops[tokIdx]) / heights[tokIdx];
    }
    if (phone) {
      const r = phone.getBoundingClientRect();
      // the phone outline is inset within the SVG viewBox (x20 y10, 200x400 of 240x420)
      const phoneLeft = r.left + (20 / 240) * r.width;
      const phoneTop = r.top + (10 / 420) * r.height;
      const phoneH = (400 / 420) * r.height; // phone outline height
      const cardW = stageW * poses[authIdx].scale; // horizontal card width
      // the card overlaps the phone's top-left corner: AUTH_OVERLAP_X of its width
      // hangs off the left edge, with its centre seated AUTH_SEAT_Y down the phone.
      authCenterX = (phoneLeft + cardW * (0.5 - AUTH_OVERLAP_X)) / window.innerWidth;
      const cardCenterDoc = phoneTop + window.scrollY + phoneH * AUTH_SEAT_Y;
      authAnchor = (cardCenterDoc - tops[authIdx]) / heights[authIdx];
    }
    if (captureInvoice) {
      const r = captureInvoice.getBoundingClientRect();
      // centre the card horizontally on the invoice, seated so it overlaps the
      // top (hangs ~25% of its height off the top edge).
      captureCenterX = (r.left + r.width / 2) / window.innerWidth;
      const cardH = stageW * poses[captureIdx].scale * (242 / 384);
      const cardCenterDoc = r.top + window.scrollY + cardH * 0.25;
      captureAnchor = (cardCenterDoc - tops[captureIdx]) / heights[captureIdx];
    }
    if (settleBank) {
      const r = settleBank.getBoundingClientRect();
      // the tile outline is inset within the viewBox (x4 y4, 232x352 of 240x360)
      const bankRight = r.left + (236 / 240) * r.width;
      const bankTop = r.top + (4 / 360) * r.height;
      const bankH = (352 / 360) * r.height;
      const cardW = stageW * poses[settleIdx].scale;
      // card overlaps the tile's top-RIGHT corner: SETTLE_OVERLAP_X of its width
      // hangs off the right edge, seated SETTLE_SEAT_Y down the tile.
      settleCenterX = (bankRight - cardW * (0.5 - SETTLE_OVERLAP_X)) / window.innerWidth;
      const cardCenterDoc = bankTop + window.scrollY + bankH * SETTLE_SEAT_Y;
      settleAnchor = (cardCenterDoc - tops[settleIdx]) / heights[settleIdx];
    }
  };
  measure();
  ScrollTrigger.addEventListener("refresh", measure);

  const easeInOut = gsap.parseEase("power2.inOut");
  // anchored cards ride this document position up with the page; tokenization
  // uses the measured seat (just above the checkout).
  const parkDocY = (i: number) =>
    tops[i] +
    (i === tokIdx
      ? tokAnchor
      : i === authIdx
        ? authAnchor
        : i === captureIdx
          ? captureAnchor
          : i === settleIdx
            ? settleAnchor
            : poses[i].anchor) *
      heights[i];
  // the card's current screen-Y centre for pose i (fixed = stuck to the viewport)
  const screenCy = (i: number, scrollY: number, vh: number) =>
    poses[i].fixed ? poses[i].anchor * vh : parkDocY(i) - scrollY;

  const render = () => {
    const scrollY = window.scrollY;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // which section the card is parked in / handing off from, and the blend t
    let i = poses.length - 1;
    let t = 0;
    for (let k = 0; k < poses.length - 1; k++) {
      const es = poses[k].enterStart ?? ENTER_START;
      const ee = poses[k].enterEnd ?? ENTER_END;
      const hStart = tops[k + 1] - es * vh;
      const hEnd = tops[k + 1] - ee * vh;
      if (scrollY < hStart) {
        i = k;
        t = 0;
        break;
      }
      if (scrollY <= hEnd) {
        i = k;
        t = (scrollY - hStart) / (hEnd - hStart);
        break;
      }
      i = k + 1;
      t = 0;
    }

    const j = Math.min(i + 1, poses.length - 1);
    const e = easeInOut(gsap.utils.clamp(0, 1, t));
    const mix = (a: number, b: number) => a + (b - a) * e;

    // the checkout's measured centre overrides tokenization's nominal x
    const poseX = (k: number) =>
      k === tokIdx
        ? tokCenterX
        : k === authIdx
          ? authCenterX
          : k === captureIdx
            ? captureCenterX
            : k === settleIdx
              ? settleCenterX
              : poses[k].x;
    // Through the journey (hero → Authorization) the card travels and hands off
    // between sections. After Authorization it stops travelling entirely:
    //   · Authorization — freezes where it parked and fades out in place
    //   · Capture / Settlement — hidden (parked at the CTA spot, so no travel-in)
    //   · CTA ("full circle") — sits static (fixed), tilting only
    let cx: number;
    let cy: number;
    let scale: number;
    if (i < authzIdx) {
      cx = mix(poseX(i), poseX(j)) * vw;
      cy = mix(screenCy(i, scrollY, vh), screenCy(j, scrollY, vh));
      scale = mix(poses[i].scale, poses[j].scale);
    } else {
      const vp = i === authzIdx ? authzIdx : ctaIdx;
      cx = poseX(vp) * vw;
      scale = poses[vp].scale;
      cy = screenCy(vp, scrollY, vh);
    }

    // tap-in progress: turns the card vertical + flattens it AS it travels into
    // (and out of) Tokenization, not after it arrives.
    tapProgress = i === tokIdx ? 1 - e : j === tokIdx ? e : 0;
    if (cardInner) gsap.set(cardInner, { rotation: tapProgress * 90 });

    // "Authorized" stamp: only presses on once the card has SETTLED in
    // Authorization (not on the way in), then lifts off as it starts to leave.
    const settled = i === authzIdx && t < 0.2;
    if (stamp && settled !== stampShown) {
      stampShown = settled;
      gsap.killTweensOf([stamp, check]);
      if (settled) {
        gsap.fromTo(
          stamp,
          { opacity: 0, scale: 1.5 },
          { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.7)" }
        );
        // the checkmark strokes itself on, just after the seal lands
        if (check)
          gsap.fromTo(
            check,
            { strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 0.45, delay: 0.18, ease: "power2.out" }
          );
      } else {
        gsap.to(stamp, { opacity: 0, scale: 1.2, duration: 0.25, ease: "power2.in" });
        if (check) gsap.set(check, { strokeDashoffset: 1 }); // reset so it redraws next time
      }
    }

    // capture: count the payout up to $49.00 once it's reached, then keep it
    if (captureAmountEl && !captureDone && i === captureIdx && t < 0.2) {
      captureDone = true;
      gsap.fromTo(
        captureProxy,
        { v: 0 },
        {
          v: 49,
          duration: 1.1,
          ease: "power2.out",
          onUpdate: () => {
            captureAmountEl.textContent = "$" + captureProxy.v.toFixed(2);
          },
        }
      );
    }

    // settlement: drop the coin in, count the deposited balance up to the net
    // payout once it's reached, then keep it.
    if (settleAmountEl && !settleDone && i === settleIdx && t < 0.2) {
      settleDone = true;
      if (settleCoin) {
        gsap.set(settleCoin, { y: -20, opacity: 0 });
        gsap.to(settleCoin, { y: 0, opacity: 1, duration: 0.3, ease: "power2.out" });
        gsap.to(settleCoin, { y: 55, opacity: 0, duration: 0.45, delay: 0.4, ease: "power1.in" });
      }
      gsap.fromTo(
        settleProxy,
        { v: 0 },
        {
          v: 47.53,
          duration: 0.9,
          delay: 0.55,
          ease: "power2.out",
          onUpdate: () => {
            settleAmountEl.textContent = "$" + settleProxy.v.toFixed(2);
          },
        }
      );
    }

    // card-stage sits at top:50%/left:50%; clear the CSS %-translate that GSAP
    // inherited (xPercent/yPercent) and place the box CENTRE at (cx, cy), scale.
    gsap.set(stage, {
      xPercent: 0,
      yPercent: 0,
      x: cx - vw / 2 - stageW / 2,
      y: cy - vh / 2 - stageW / 2,
      scale,
    });

    // Visibility. Through Authorization the card is fully visible; the moment
    // Capture begins it's hidden (no exit animation). It enters the CTA the same
    // way the text does — a fade-in at the section's "top 70%" reveal point — but
    // in place, without moving.
    const inCtaReveal = scrollY >= tops[ctaIdx] - 0.7 * vh;
    if (!inCtaReveal) {
      if (i === authzIdx) gsap.set(stage, { opacity: 1 });
      else if (i === captureIdx || i === settleIdx) gsap.set(stage, { opacity: 0 });
    }
    if (inCtaReveal !== ctaShown) {
      ctaShown = inCtaReveal;
      gsap.killTweensOf(stage, "opacity");
      gsap.killTweensOf(ctaBlur);
      if (inCtaReveal) {
        // full card vibrancy at the CTA (the hero leaves this dimmed at 0.42)
        body.style.setProperty("--card-opacity", "1");
        // fade in AND resolve from blur → sharp, like the hero
        gsap.fromTo(stage, { opacity: 0 }, { opacity: 1, duration: 0.9, ease: "power2.out" });
        gsap.fromTo(ctaBlur, { b: 16 }, {
          b: 0,
          duration: 0.9,
          ease: "power2.out",
          onUpdate: () => body.style.setProperty("--card-blur", ctaBlur.b + "px"),
        });
      } else {
        gsap.set(stage, { opacity: 0 });
      }
    }
    // dead still through the CTA reveal + while leaving Authorization: fixed tilt
    cardStatic = inCtaReveal || (i === authzIdx && t > 0.1);
    tiltScale = i === valueIdx ? 2.4 : 1; // more pronounced float in the 2nd (Value) section

    // hero glow resolves only in the back half of the hero→value travel (i === 0),
    // so it sharpens after it has shrunk; fully sharp everywhere after.
    if (!inCtaReveal) {
      const resolveT =
        i === 0 ? gsap.utils.clamp(0, 1, (t - RESOLVE_DELAY) / (1 - RESOLVE_DELAY)) : 1;
      body.style.setProperty("--card-blur", HERO_BLUR * (1 - resolveT) + "px");
      body.style.setProperty("--card-opacity", String(HERO_OPACITY + (1 - HERO_OPACITY) * resolveT));
    }
  };

  render();
  ScrollTrigger.create({
    trigger: pageMain,
    start: "top top",
    end: "bottom bottom",
    onUpdate: render,
  });

  // Subtle, continuous tilt/float on the card — its amplitude is damped to 0
  // (perfectly flat) as the card taps into the checkout (tapProgress), so the
  // flatten happens during the travel, in step with the vertical turn above.
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (card && !reduceMotion) {
    gsap.ticker.add((time) => {
      const damp = (1 - tapProgress) * tiltScale;
      const a = Math.sin(time * 0.9);
      const b = Math.sin(time * 0.9 + 1.2);
      const rotY = (-5 + a * 2.5) * damp;
      const rotX = (3 + b * 1.5) * damp;
      if (cardStatic) {
        // dead still — a fixed tilt (a touch more 3D), no oscillation, no bob
        gsap.set(card, { rotationY: -19, rotationX: 11, rotationZ: 0, y: 0 });
        if (stamp) gsap.set(stamp, { rotationY: -19, rotationX: 11, y: 0 });
        return;
      }
      const bob = a * 5 * damp;
      gsap.set(card, { rotationY: rotY, rotationX: rotX, rotationZ: (-0.5 + a * 0.5) * damp, y: bob });
      // the stamp is "pressed onto" the card, so it shares the same 2.5D tilt/bob
      // (its scale/opacity/rotationZ are owned by the press tween, untouched here)
      if (stamp) gsap.set(stamp, { rotationY: rotY, rotationX: rotX, y: bob });
    });
  } else if (card) {
    gsap.set(card, { rotationX: 0, rotationY: 0, rotationZ: 0, y: 0 });
  }
}

export function initAnimations() {
  initSmoothScroll();
  initHeroAnimation();
  initHeroRotator();
  initNavbar();
  initInertLinks();
  initSectionReveals();
  initBackgroundFlow();
  initCardPoseTravel();
}
