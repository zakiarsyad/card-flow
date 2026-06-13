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

/**
 * The mobile hamburger menu + the site's link behaviour.
 *
 * This is a demo: links never leave the page. In-page anchors (the logo, the
 * hero CTA, the nav/mobile-menu items) smooth-scroll to their section and close
 * the mobile menu first; everything else (Sign in, docs, …) is inert.
 */
export function initMenu() {
  const navbar = document.querySelector<HTMLElement>(".navbar");
  const burger = document.querySelector<HTMLButtonElement>(".nav_burger");
  const lenis = () => (window as any).__lenis;

  const isOpen = () => navbar?.classList.contains("is-menu-open") ?? false;
  const setMenu = (open: boolean) => {
    if (!navbar) return;
    navbar.classList.toggle("is-menu-open", open);
    burger?.setAttribute("aria-expanded", String(open));
    burger?.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    // lock the page behind the overlay (lenis is absent under reduced motion)
    open ? lenis()?.stop() : lenis()?.start();
  };

  burger?.addEventListener("click", () => setMenu(!isOpen()));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) setMenu(false);
  });

  const scrollTo = (target: number | HTMLElement) => {
    const l = lenis();
    // force: scroll even if lenis was just stopped for the menu overlay
    if (l) l.scrollTo(target, { force: true });
    else {
      const top = typeof target === "number" ? target : target.offsetTop;
      window.scrollTo({ top, behavior: "smooth" });
    }
  };

  document.addEventListener("click", (event) => {
    const el = (event.target as HTMLElement).closest<HTMLElement>("a, button");
    if (!el) return;
    if (el === burger || el.closest(".nav_burger")) return; // handled above
    event.preventDefault(); // never actually navigate

    // logo → top; any in-page anchor → its section. Close the menu first so the
    // overlay clears and lenis is running before the scroll.
    let target: number | HTMLElement | null = null;
    if (el.closest(".navbar_logo")) target = 0;
    else {
      const href = el.getAttribute("href") ?? "";
      if (href.startsWith("#") && href.length > 1) target = document.getElementById(href.slice(1));
    }
    if (target === null) return;
    setMenu(false);
    scrollTo(target);
  });
}
