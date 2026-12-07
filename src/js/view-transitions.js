const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

let sequence = 0;

function prefersReducedMotion() {
  return window.matchMedia(REDUCED_MOTION).matches;
}

export function initCrossDocumentTransitions() {
  window.addEventListener("pagereveal", (event) => {
    if (!event.viewTransition) return;
    document.documentElement.classList.add("is-page-transition");
  });
}

export function runViewTransition(update, { results = false } = {}) {
  const supported = typeof document.startViewTransition === "function";

  if (!supported || prefersReducedMotion()) {
    update();
    return Promise.resolve();
  }

  const root = document.documentElement;
  const current = ++sequence;
  if (results) root.classList.add("is-results-transition");

  const cleanup = () => {
    if (current !== sequence) return;
    root.classList.remove("is-results-transition");
  };

  const transition = document.startViewTransition(update);
  return transition.finished.then(cleanup, cleanup);
}
