import { state } from "./state.js";

function isTypingField(target) {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target?.isContentEditable === true
  );
}

function isDrawerOpen() {
  return document.querySelector(".drawer.is-open") !== null;
}

function isModalOpen() {
  return document.querySelector("dialog[open]") !== null;
}

export function initSearch({ input, clearButton, onChange }) {
  const sync = () => {
    if (input.value !== state.query) input.value = state.query;
    clearButton.hidden = state.query.length === 0;
  };

  const submit = () => {
    state.query = input.value.trim();
    clearButton.hidden = state.query.length === 0;
    onChange();
  };

  const clear = () => {
    input.value = "";
    state.query = "";
    clearButton.hidden = true;
    input.focus();
    onChange();
  };

  input.addEventListener("input", submit);
  clearButton.addEventListener("click", clear);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.activeElement === input && input.value) {
      clear();
      return;
    }

    if (event.key === "/" && !isTypingField(event.target) && !isDrawerOpen() && !isModalOpen()) {
      event.preventDefault();
      input.focus();
    }
  });

  sync();

  return { sync };
}
