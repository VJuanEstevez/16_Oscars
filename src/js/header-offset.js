// Publica la altura real de la cabecera para el anclaje de títulos de sección.
const VARIABLE = "--header-height";

function publish(header) {
  const height = header ? Math.round(header.offsetHeight) : 0;
  document.documentElement.style.setProperty(VARIABLE, `${height}px`);
}

export function initHeaderOffset(selector = ".site-header") {
  const header = document.querySelector(selector);
  if (!header) return;

  publish(header);

  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(() => publish(header));
    observer.observe(header);
    return;
  }

  window.addEventListener("resize", () => publish(header));
}
