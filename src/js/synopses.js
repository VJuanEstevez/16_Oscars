let synopsesPromise = null;

export function loadSynopses() {
  synopsesPromise ??= import("../data/synopses.js")
    .then((module) => module.synopses)
    .catch(() => ({}));

  return synopsesPromise;
}

export function preloadSynopses() {
  void loadSynopses();
}
