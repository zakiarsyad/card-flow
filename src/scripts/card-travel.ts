import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * The persistent card's journey. One pose per section:
 *  x      — horizontal CENTRE of the card, as a fraction of viewport width
 *  scale  — card size
 *  anchor — vertical CENTRE of the card, as a fraction down the SECTION. The
 *           card is glued here and rides the content UP (so it feels parked in
 *           the section) until its centre nears the top, then it hands off.
 *
 * `fixed` poses stay put in the viewport (the hero glow backdrop); the rest are
 * anchored to the section and ride the content up. enterStart/enterEnd override
 * when this pose hands off to the next (vh fractions; see render()).
 *
 * dockX/dockAnchor are measured overrides written by measure() for sections
 * where the card docks onto the illustration (see DOCKS below).
 */
type Pose = {
  id: string;
  x: number;
  scale: number;
  anchor: number;
  fixed?: boolean;
  enterStart?: number;
  enterEnd?: number;
  dockX?: number;
  dockAnchor?: number;
};

const POSES: Pose[] = [
  { id: "hero", x: 0.5, scale: 3.4, anchor: 0.5, fixed: true, enterStart: 0.7, enterEnd: 0.3 },
  { id: "value", x: 0.5, scale: 0.55, anchor: 0.2, enterStart: 1.1, enterEnd: 0.3 },
  { id: "tokenization", x: 0.3, scale: 0.5, anchor: 0.5, enterStart: 0.9, enterEnd: 0.3 },
  { id: "authentication", x: 0.3, scale: 0.56, anchor: 0.5, enterStart: 0.77, enterEnd: 0.15 },
  { id: "authorization", x: 0.7, scale: 0.82, anchor: 0.5, enterStart: 0.62, enterEnd: 0.15 },
  { id: "capture", x: 0.7, scale: 0.72, anchor: 0.5, enterStart: 0.82, enterEnd: 0.15 },
  { id: "settlement", x: 0.3, scale: 0.5, anchor: 0.5, enterStart: 0.78, enterEnd: 0.35 },
  { id: "cta", x: 0.68, scale: 0.95, anchor: 0.5 },
];

const CARD_RATIO = 242 / 384; // card height : width (the SVG viewBox)

/**
 * Measured docking: where a section's card sits ON its illustration. Each
 * seat() gets the illustration's rect plus the card's scaled size, and returns
 * the card-centre target (viewport-x px, document-y px). Re-measured on every
 * ScrollTrigger refresh so it tracks any viewport size.
 */
const DOCKS: Record<
  string,
  { target: string; seat: (r: DOMRect, card: { w: number; h: number }) => { cx: number; docY: number } }
> = {
  // vertical (rotated) card inserted into the checkout's top — its on-screen
  // height is its WIDTH, hanging 42% of it into the window
  tokenization: {
    target: ".checkout_site",
    seat: (r, card) => ({
      cx: r.left + r.width / 2,
      docY: r.top + window.scrollY - card.w / 2 + card.w * 0.42,
    }),
  },
  // card overlaps the phone's TOP-LEFT corner: 70% of its width hangs off the
  // left edge, centre seated 27% down the phone (outline inset in the viewBox:
  // x20 y10, 200x400 of 240x420)
  authentication: {
    target: ".auth_phone",
    seat: (r, card) => {
      const left = r.left + (20 / 240) * r.width;
      const top = r.top + (10 / 420) * r.height;
      const h = (400 / 420) * r.height;
      return { cx: left + card.w * (0.5 - 0.7), docY: top + window.scrollY + h * 0.27 };
    },
  },
  // card centred on the invoice, hanging ~25% of its height off the top
  capture: {
    target: ".capture_invoice",
    seat: (r, card) => ({
      cx: r.left + r.width / 2,
      docY: r.top + window.scrollY + card.h * 0.25,
    }),
  },
  // card overlaps the bank tile's TOP-RIGHT corner: 55% of its width hangs off
  // the right edge, centre seated 20% down the tile (outline inset: x4 y4,
  // 232x352 of 240x360)
  settlement: {
    target: ".settlement_bank",
    seat: (r, card) => {
      const right = r.left + (236 / 240) * r.width;
      const top = r.top + (4 / 360) * r.height;
      const h = (352 / 360) * r.height;
      return { cx: right - card.w * (0.5 - 0.55), docY: top + window.scrollY + h * 0.2 };
    },
  },
};

// Default hand-off window: tied to the NEXT section entering the viewport (so
// the card glues to a section as its content appears), finishing well before
// the card reaches the top — so it never slips under the navbar.
const ENTER_START = 0.95; // hand off when the next section's top is this far down the viewport
const ENTER_END = 0.45; //   ...and finish here (smaller = further up the viewport)

// Hero "resolve": the card starts as a big, dim, blurred glow and only
// sharpens + brightens in the LATER part of its travel to Value — so it comes
// into focus AFTER it has shrunk to size, not while still huge.
const HERO_BLUR = 44; // px, on the scaled-up card
const HERO_OPACITY = 0.42;
const RESOLVE_DELAY = 0.6; // start sharpening only after this much of the travel is done

export function initCardPoseTravel() {
  const stage = document.querySelector<HTMLElement>(".card-stage");
  if (!stage) return;

  // Mobile (≤900px) hides the travelling card entirely — skip the whole scroll
  // system (no render loop, no float ticker) and just pin the money amounts to
  // their final values so the panels read correctly as statics.
  if (getComputedStyle(stage).display === "none") {
    const cap = document.getElementById("captureAmount");
    const dep = document.getElementById("settleAmount");
    if (cap) cap.textContent = "$49.00";
    if (dep) dep.textContent = "$47.53";
    return;
  }

  const poses = POSES;
  const els = poses.map((p) => document.getElementById(p.id) as HTMLElement);
  const body = document.body;
  const pageMain = document.querySelector<HTMLElement>(".page-main")!;

  const idx = (id: string) => poses.findIndex((p) => p.id === id);
  const valueIdx = idx("value");
  const tokIdx = idx("tokenization");
  const authzIdx = idx("authorization");
  const captureIdx = idx("capture");
  const settleIdx = idx("settlement");
  const ctaIdx = idx("cta");

  const cardInner = stage.querySelector<HTMLElement>(".card_inner");
  const card = stage.querySelector<HTMLElement>(".credit_card");

  let stageW = 0;
  let tops: number[] = [];
  let heights: number[] = [];
  let tapProgress = 0; // 0 = floating card, 1 = flat vertical card tapped into the checkout
  let cardStatic = false; // dead still — fixed tilt, no float (Authorization exit + CTA)
  let tiltScale = 1; // scales the float amplitude per section (more pronounced in Value)

  // authorization: an "Authorized" slip presses onto the card once it settles
  const stamp = stage.querySelector<HTMLElement>(".approve_stamp");
  const check = stamp?.querySelector<SVGPathElement>(".approve_check") ?? null;
  let stampShown = false;
  if (stamp) gsap.set(stamp, { rotation: -10 }); // the slip's resting tilt

  // capture / settlement: amounts count up ONCE when the card settles there
  const captureAmountEl = document.getElementById("captureAmount");
  const captureProxy = { v: 0 };
  let captureDone = false;
  const settleAmountEl = document.getElementById("settleAmount");
  const settleCoin = document.querySelector<SVGGElement>(".settlement_bank .settle_coin");
  const settleProxy = { v: 0 };
  let settleDone = false;

  // the card bows out after Authorization: hidden through Capture + Settlement,
  // then fades back in (resolving from blur) for the CTA finale.
  let ctaShown = false;
  const ctaBlur = { b: 0 }; // animated 16 → 0 as the CTA card resolves from blur

  const measure = () => {
    stageW = stage.offsetWidth;
    tops = els.map((el) => el.offsetTop);
    heights = els.map((el) => el.offsetHeight);

    poses.forEach((pose, i) => {
      const dock = DOCKS[pose.id];
      if (!dock) return;
      const el = document.querySelector(dock.target);
      if (!el) return;
      const w = stageW * pose.scale;
      const { cx, docY } = dock.seat(el.getBoundingClientRect(), { w, h: w * CARD_RATIO });
      pose.dockX = cx / window.innerWidth;
      pose.dockAnchor = (docY - tops[i]) / heights[i];
    });
  };
  measure();
  ScrollTrigger.addEventListener("refresh", measure);

  const easeInOut = gsap.parseEase("power2.inOut");
  // a measured dock (seated on the illustration) overrides the nominal pose
  const poseX = (k: number) => poses[k].dockX ?? poses[k].x;
  // anchored cards ride this document position up with the page
  const parkDocY = (i: number) =>
    tops[i] + (poses[i].dockAnchor ?? poses[i].anchor) * heights[i];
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

    // Through the journey (hero → Authorization) the card travels and hands off
    // between sections. After Authorization it stops travelling entirely:
    //   · Authorization — rides off with the content, dead still
    //   · Capture / Settlement — hidden (parked at the CTA spot, so no travel-in)
    //   · CTA ("full circle") — sits still, fixed tilt only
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

    // "Authorized" slip: only presses on once the card has SETTLED in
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
        // the checkmark strokes itself on, just after the slip lands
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

    // capture: count the total up to $49.00 once it's reached, then keep it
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

    // settlement: drop the coin in, then count the deposited balance up to the
    // net payout once it's reached, and keep it.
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
      if (stage.style.opacity === "0") return; // card hidden (capture/settlement) — skip the work
      if (cardStatic) {
        // dead still — a fixed tilt (a touch more 3D), no oscillation, no bob
        gsap.set(card, { rotationY: -19, rotationX: 11, rotationZ: 0, y: 0 });
        if (stamp) gsap.set(stamp, { rotationY: -19, rotationX: 11, y: 0 });
        return;
      }
      const damp = (1 - tapProgress) * tiltScale;
      const a = Math.sin(time * 0.9);
      const b = Math.sin(time * 0.9 + 1.2);
      const rotY = (-5 + a * 2.5) * damp;
      const rotX = (3 + b * 1.5) * damp;
      const bob = a * 5 * damp;
      gsap.set(card, { rotationY: rotY, rotationX: rotX, rotationZ: (-0.5 + a * 0.5) * damp, y: bob });
      // the slip is "pressed onto" the card, so it shares the same 2.5D tilt/bob
      // (its scale/opacity/rotationZ are owned by the press tween, untouched here)
      if (stamp) gsap.set(stamp, { rotationY: rotY, rotationX: rotX, y: bob });
    });
  } else if (card) {
    gsap.set(card, { rotationX: 0, rotationY: 0, rotationZ: 0, y: 0 });
  }
}
