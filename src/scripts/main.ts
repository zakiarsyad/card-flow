import { initSmoothScroll } from "./scroll";
import { initNavbar, initMenu } from "./navbar";
import { initHeroAnimation, initSectionReveals } from "./reveals";
import { initBackgroundFlow } from "./background";
import { initCardPoseTravel } from "./card-travel";

/** Boot every scroll/animation system. Called once on DOMContentLoaded. */
export function initAnimations() {
  initSmoothScroll();
  initHeroAnimation();
  initNavbar();
  initMenu();
  initSectionReveals();
  initBackgroundFlow();
  initCardPoseTravel();

  // The card choreography initializes for exactly one side of the 900px
  // breakpoint (desktop runs the travel system, mobile skips it for the static
  // scenes). Crossing the breakpoint (tablet rotation, window resize) would
  // leave it half-initialized — a clean reload re-boots the right mode.
  window.matchMedia("(max-width: 900px)").addEventListener("change", () => {
    window.location.reload();
  });
}
