import { allDecades, filterPeople, sortPeople } from "./filters.js";
import { initModal } from "./modal.js";
import { pageConfigs } from "./pages.js";
import { initScrollTop } from "./scroll-top.js";
import { initSearch } from "./search.js";
import { loadState, state, syncUrl } from "./state.js";
import { renderEmpty, renderList } from "./ui.js";
import { initCrossDocumentTransitions, runViewTransition } from "./view-transitions.js";

const FILTER_SEPARATOR = " · ";

function yearNumber(year) {
  return parseInt(year, 10);
}

async function boot() {
  const baseConfig = pageConfigs[document.body.dataset.page] ?? pageConfigs.actresses;
  const { data, nominations } = await baseConfig.load();
  const config = { ...baseConfig, data, nominations };
  const entries = config.data;
  const hasCategory = config.categories.length > 0;

  const stateOptions = {
    orders: config.orders,
    categories: config.categories,
    hasCategory,
  };

  const urlOptions = {
    hasCategory,
    defaultOrder: config.orders[0],
  };

  const elements = {
    searchInput: document.getElementById("search-input"),
    searchClear: document.getElementById("search-clear"),
    resultCount: document.getElementById("result-count"),
    orderSelect: document.getElementById("order-filter"),
    categorySelect: document.getElementById("category-filter"),
    categoryGroup: document.getElementById("category-group"),
    decadeSelect: document.getElementById("decade-filter"),
    columnsRange: document.getElementById("columns-range"),
    columnsValue: document.getElementById("columns-value"),
    winnerList: document.getElementById("winner-list"),
    emptyState: document.getElementById("empty-state"),
    pageLinks: [...document.querySelectorAll(".page-link")],
    figures: document.getElementById("figures"),
    sectionTitle: document.querySelector(".section-title"),
    modal: document.getElementById("entry-modal"),
  };

  let modal;

  function openEntry(entry, source) {
    modal.open(entry, source);
  }

  function emptyMessage() {
    if (state.query) return `Sin coincidencias con «${state.query}»`;

    if (state.category !== "all" || state.decade !== "all") {
      return config.emptyFilters;
    }

    return "Todavía no hay datos que mostrar.";
  }

  function countLabel(total) {
    if (total === 0) return "Sin resultados";
    return total === 1 ? `1 ${config.nouns[0]}` : `${total} ${config.nouns[1]}`;
  }

  function renderFigures() {
    const years = new Set();

    entries.forEach((entry) => {
      entry.awards.forEach((award) => years.add(award.year));
    });

    const sortedYears = [...years].sort((a, b) => yearNumber(a) - yearNumber(b));
    const values = [
      `${years.size} ceremonias`,
      `${config.awardsCount(entries, nominations)} estatuillas`,
      `${entries.length} ${config.nouns[1]}`,
      `${sortedYears[0]} — ${sortedYears[sortedYears.length - 1]}`,
    ];

    const fragment = document.createDocumentFragment();

    values.forEach((value, index) => {
      if (index > 0) {
        const separator = document.createElement("span");
        separator.className = "separator";
        separator.textContent = FILTER_SEPARATOR;
        fragment.appendChild(separator);
      }

      fragment.appendChild(document.createTextNode(value));
    });

    elements.figures.replaceChildren(fragment);
  }

  function renderDecades() {
    const options = [{ value: "all", label: "Todas" }].concat(
      allDecades(entries).map((decade) => ({ value: decade, label: `${decade}s` }))
    );

    const nodes = options.map(({ value, label }) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      return option;
    });

    elements.decadeSelect.replaceChildren(...nodes);
  }

  function populateOrderOptions() {
    const nodes = config.orders.map((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = config.orderLabels[value] ?? value;
      return option;
    });

    elements.orderSelect.replaceChildren(...nodes);
  }

  function populateCategoryOptions() {
    if (!hasCategory) {
      elements.categoryGroup.hidden = true;
      return;
    }

    const nodes = config.categories.map((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = config.categoryLabels[value] ?? value;
      return option;
    });

    elements.categorySelect.replaceChildren(...nodes);
  }

  function bindSelect(select, key) {
    select.addEventListener("change", () => {
      state[key] = select.value;
      update();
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
    const shown = sortPeople(filterPeople(entries, state, config), state.order, config);
    const total = shown.length;

    renderList(elements.winnerList, shown, openEntry, config);

    elements.emptyState.hidden = total > 0;
    elements.resultCount.textContent = countLabel(total);

    if (total === 0) renderEmpty(elements.emptyState, emptyMessage());
  }

  function syncControls() {
    elements.orderSelect.value = state.order;
    if (hasCategory) elements.categorySelect.value = state.category;
    applyColumns();

    const known = [...elements.decadeSelect.options].some((option) => option.value === state.decade);
    if (!known) state.decade = "all";
    elements.decadeSelect.value = state.decade;
  }

  function update({ updateUrl = true, transition = true, results = true } = {}) {
    const commit = () => {
      if (updateUrl) syncUrl(urlOptions);
      syncPageLinks();
      syncControls();
      render();
    };

    if (transition) runViewTransition(commit, { results });
    else commit();
  }

  elements.searchInput.placeholder = config.searchPlaceholder;
  elements.searchInput.setAttribute("aria-label", config.searchPlaceholder);
  elements.sectionTitle.textContent = config.sectionTitle;

  const search = initSearch({
    input: elements.searchInput,
    clearButton: elements.searchClear,
    onChange: () => update({ transition: false }),
  });

  modal = initModal({ dialog: elements.modal, config });

  loadState(stateOptions);
  populateOrderOptions();
  populateCategoryOptions();
  renderDecades();
  renderFigures();
  bindSelect(elements.orderSelect, "order");
  if (hasCategory) bindSelect(elements.categorySelect, "category");
  bindSelect(elements.decadeSelect, "decade");

  elements.columnsRange.addEventListener("input", () => {
    state.columns = Number(elements.columnsRange.value);
    applyColumns();
    syncPageLinks();
    syncUrl(urlOptions);
  });

  window.addEventListener("popstate", () => {
    loadState(stateOptions);
    search.sync();
    update({ updateUrl: false });
  });

  search.sync();
  update({ transition: false });
}

initCrossDocumentTransitions();
initScrollTop();
boot();
