import { actresses } from "../data/actresses.js";
import { actors } from "../data/actors.js";
import { allDecades, filterPeople, sortPeople } from "./filters.js";
import { initMenu } from "./menu.js";
import { initModal } from "./modal.js";
import { initSearch } from "./search.js";
import { loadState, state, syncUrl } from "./state.js";
import { renderEmpty, renderList } from "./ui.js";

const page = document.body.dataset.page === "actors" ? "actors" : "actresses";
const people = page === "actors" ? actors : actresses;
const nouns = page === "actors" ? ["actor", "actores"] : ["actriz", "actrices"];

const elements = {
  searchInput: document.getElementById("search-input"),
  searchClear: document.getElementById("search-clear"),
  resultCount: document.getElementById("result-count"),
  decadeSelect: document.getElementById("decade-filter"),
  columnsRange: document.getElementById("columns-range"),
  columnsValue: document.getElementById("columns-value"),
  winnerList: document.getElementById("winner-list"),
  emptyState: document.getElementById("empty-state"),
  orderChips: [...document.querySelectorAll("[data-order]")],
  categoryChips: [...document.querySelectorAll("[data-category]")],
  pageLinks: [...document.querySelectorAll(".page-link")],
  menuToggle: document.getElementById("menu-toggle"),
  drawer: document.getElementById("drawer"),
  drawerClose: document.getElementById("drawer-close"),
  veil: document.getElementById("veil"),
  modal: document.getElementById("person-modal")
};

let modal;

function openPerson(person) {
  modal.open(person);
}

function syncPressed(buttons, isActive) {
  buttons.forEach((button) => {
    const active = isActive(button);
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function emptyMessage() {
  if (state.query) return `Sin coincidencias con «${state.query}»`;

  if (state.category !== "all" || state.decade !== "all") {
    return "Ningún intérprete coincide con los filtros seleccionados.";
  }

  return "Todavía no hay datos que mostrar.";
}

function countLabel(total) {
  if (total === 0) return "Sin resultados";
  return total === 1 ? `1 ${nouns[0]}` : `${total} ${nouns[1]}`;
}

function renderDecades() {
  const options = [{ value: "all", label: "Todas" }].concat(
    allDecades(people).map((decade) => ({ value: decade, label: `${decade}s` }))
  );

  const nodes = options.map(({ value, label }) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
  });

  elements.decadeSelect.replaceChildren(...nodes);
}

function bindGroup(buttons, key) {
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      state[key] = button.dataset[key];
      update();
    });
  });
}

function syncPageLinks() {
  const search = window.location.search;

  elements.pageLinks.forEach((link) => {
    const target = new URL(link.getAttribute("href"), window.location.href);
    link.href = `${target.pathname}${search}`;
  });
}

function applyColumns() {
  elements.columnsRange.value = String(state.columns);
  elements.columnsRange.setAttribute("aria-valuetext", `${state.columns} columnas`);
  elements.columnsValue.textContent = String(state.columns);
  elements.winnerList.style.setProperty("--columns", String(state.columns));
}

function render() {
  const shown = sortPeople(filterPeople(people, state), state.order);
  const total = shown.length;

  renderList(elements.winnerList, shown, openPerson);

  elements.emptyState.hidden = total > 0;
  elements.resultCount.textContent = countLabel(total);

  if (total === 0) renderEmpty(elements.emptyState, emptyMessage());
}

function syncControls() {
  syncPressed(elements.orderChips, (button) => button.dataset.order === state.order);
  syncPressed(elements.categoryChips, (button) => button.dataset.category === state.category);
  applyColumns();

  const known = [...elements.decadeSelect.options].some((option) => option.value === state.decade);
  if (!known) state.decade = "all";
  elements.decadeSelect.value = state.decade;
}

function update({ updateUrl = true } = {}) {
  if (updateUrl) syncUrl();
  syncPageLinks();
  syncControls();
  render();
}

const search = initSearch({
  input: elements.searchInput,
  clearButton: elements.searchClear,
  onChange: () => update()
});

modal = initModal({ dialog: elements.modal, gender: page });

initMenu({
  toggle: elements.menuToggle,
  drawer: elements.drawer,
  closeButton: elements.drawerClose,
  veil: elements.veil
});

loadState();
renderDecades();
bindGroup(elements.orderChips, "order");
bindGroup(elements.categoryChips, "category");

elements.decadeSelect.addEventListener("change", () => {
  state.decade = elements.decadeSelect.value;
  update();
});

elements.columnsRange.addEventListener("input", () => {
  state.columns = Number(elements.columnsRange.value);
  applyColumns();
  syncPageLinks();
  syncUrl();
});

window.addEventListener("popstate", () => {
  loadState();
  search.sync();
  update({ updateUrl: false });
});

search.sync();
update();
