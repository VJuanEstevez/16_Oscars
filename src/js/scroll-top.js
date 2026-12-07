const SHOW_AFTER = 480;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const SVG_NS = "http://www.w3.org/2000/svg";

function createArrowIcon() {
  const icon = document.createElementNS(SVG_NS, "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("focusable", "false");
  icon.classList.add("scroll-top-icon");

  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M12 19V5M5 12l7-7 7 7");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");

  icon.appendChild(path);
  return icon;
}

function createButton() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "scroll-top";
  button.setAttribute("aria-label", "Volver arriba");
  button.inert = true;
  button.setAttribute("aria-hidden", "true");
  button.appendChild(createArrowIcon());
  return button;
}

function scrollTarget() {
  const main = document.getElementById("main") ?? document.querySelector("main");

  if (main && !main.hasAttribute("tabindex")) {
    main.setAttribute("tabindex", "-1");
  }

  return main;
}

export function initScrollTop() {
  const button = createButton();
  const motionQuery = window.matchMedia(REDUCED_MOTION);
  let visible = false;
  let frame = 0;

  document.body.appendChild(button);

  function setVisible(next) {
    if (next === visible) return;
    visible = next;
    button.classList.toggle("is-visible", visible);
    button.inert = !visible;

    if (visible) button.removeAttribute("aria-hidden");
    else button.setAttribute("aria-hidden", "true");
  }

  function syncVisibility() {
    setVisible(window.scrollY > SHOW_AFTER);
  }

  function onScroll() {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      syncVisibility();
    });
  }

  button.addEventListener("click", () => {
    const behavior = motionQuery.matches ? "auto" : "smooth";

    scrollTarget()?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, left: 0, behavior });
  });

  window.addEventListener("scroll", onScroll, { passive: true });
  syncVisibility();
}
