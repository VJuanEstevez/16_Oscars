const FOCUSABLE = 'a[href], button:not([disabled])';

export function initMenu({ toggle, drawer, closeButton, veil }) {
  let lastFocused = null;

  const isOpen = () => drawer.classList.contains("is-open");

  function focusableItems() {
    return [...drawer.querySelectorAll(FOCUSABLE)].filter((item) => item.offsetParent !== null);
  }

  function handleKeydown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== "Tab") return;

    const items = focusableItems();
    if (!items.length) return;

    const first = items[0];
    const last = items[items.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function open() {
    lastFocused = document.activeElement;
    drawer.classList.add("is-open");
    drawer.removeAttribute("inert");
    veil.classList.add("is-visible");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Cerrar el menú");
    document.addEventListener("keydown", handleKeydown);
    closeButton.focus();
  }

  function close({ restoreFocus = true } = {}) {
    if (!isOpen()) return;
    drawer.classList.remove("is-open");
    drawer.setAttribute("inert", "");
    veil.classList.remove("is-visible");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Abrir el menú");
    document.removeEventListener("keydown", handleKeydown);

    if (restoreFocus) {
      const target = lastFocused instanceof HTMLElement ? lastFocused : toggle;
      target.focus();
    }
  }

  toggle.addEventListener("click", () => {
    if (isOpen()) close();
    else open();
  });

  closeButton.addEventListener("click", () => close());
  veil.addEventListener("click", () => close());

  drawer.addEventListener("click", (event) => {
    if (event.target.closest("a")) close({ restoreFocus: false });
  });

  return { open, close };
}
