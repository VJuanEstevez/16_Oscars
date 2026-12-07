// Tooltip propio para iconos con data-tooltip (solo puntero; el detalle
// equivalente vive en el aria-label de la fila).
const HOVER_QUERY = "(hover: hover) and (pointer: fine)";

let tooltip = null;
let current = null;
let enabled = false;

function ensureTooltip() {
  if (tooltip) return tooltip;

  tooltip = document.createElement("div");
  tooltip.className = "tooltip";
  tooltip.setAttribute("role", "tooltip");
  tooltip.setAttribute("aria-hidden", "true");
  tooltip.hidden = true;
  document.body.appendChild(tooltip);
  return tooltip;
}

function hostFor(target) {
  return target.closest("dialog[open]") ?? document.body;
}

function place(target) {
  const node = ensureTooltip();
  const host = hostFor(target);

  if (node.parentElement !== host) host.appendChild(node);

  const rect = target.getBoundingClientRect();
  const tip = node.getBoundingClientRect();

  let top = rect.top - tip.height - 10;
  if (top < 8) top = rect.bottom + 10;

  let left = rect.left + rect.width / 2;
  left = Math.max(tip.width / 2 + 8, Math.min(left, window.innerWidth - tip.width / 2 - 8));

  node.style.top = `${Math.round(top)}px`;
  node.style.left = `${Math.round(left)}px`;
}

function show(target) {
  const text = target.dataset.tooltip;
  if (!text) return hide();

  const node = ensureTooltip();
  node.textContent = text;
  node.hidden = false;
  place(target);
}

function hide() {
  current = null;
  if (!tooltip) return;
  tooltip.hidden = true;
  tooltip.textContent = "";
}

function onPointerOver(event) {
  if (!(event.target instanceof Element)) return;

  const target = event.target.closest("[data-tooltip]");
  if (target === current) return;

  current = target;
  if (target) show(target);
  else hide();
}

export function initTooltips() {
  if (enabled) return;
  enabled = true;

  ensureTooltip();

  if (!window.matchMedia(HOVER_QUERY).matches) return;

  document.addEventListener("pointerover", onPointerOver);
  document.addEventListener("click", hide, true);
  window.addEventListener("scroll", hide, true);
  window.addEventListener("resize", hide);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hide();
  });
  document.addEventListener(
    "close",
    (event) => {
      if (event.target instanceof HTMLDialogElement) hide();
    },
    true
  );
}
