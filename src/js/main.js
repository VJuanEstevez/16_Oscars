import { filterPeople, sortPeople } from "./filters.js";
import { searchSectionsSync } from "./global-search.js";
import {
  populateCategoryOptions,
  populateOrderOptions,
  renderDecades,
  renderFigures,
} from "./header-controls.js";
import { initHeaderOffset } from "./header-offset.js";
import { initModal } from "./modal.js";
import { pageConfigs } from "./pages.js";
import { loadSection, preloadSectionData } from "./sections.js";
import { initScrollTop } from "./scroll-top.js";
import { renderSearchGroups } from "./search-results.js";
import { initSearch } from "./search.js";
import { loadState, state, syncUrl } from "./state.js";
import { initTooltips } from "./tooltip.js";
import { renderEmpty, renderList } from "./ui.js";
import { initCrossDocumentTransitions, runViewTransition } from "./view-transitions.js";

function currentPageKey() {
  const key = document.body.dataset.page;
  return key in pageConfigs ? key : "actresses";
}

async function boot() {
  const pageKey = currentPageKey();
  const [config] = await Promise.all([loadSection(pageKey), preloadSectionData()]);

  const entries = config.data;
  const nominations = config.nominations;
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
    searchResults: document.getElementById("search-results"),
    section: document.querySelector(".section"),
    pageLinks: [...document.querySelectorAll(".page-link")],
    figures: document.getElementById("figures"),
    sectionTitle: document.querySelector(".section-title"),
    modal: document.getElementById("entry-modal"),
  };

  let modal;

  async function openEntry(entry, source, key = pageKey) {
    const fullConfig = key === pageKey ? config : await loadSection(key);
    modal.open(entry, fullConfig, source);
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

  function globalCountLabel(total) {
    if (total === 0) return "Sin resultados";
    return total === 1 ? "1 resultado" : `${total} resultados`;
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
    document.documentElement.style.setProperty("--columns", String(state.columns));
  }

  function renderLocal() {
    const shown = sortPeople(filterPeople(entries, state, config), state.order, config);
    const total = shown.length;

    renderList(elements.winnerList, shown, openEntry, config);

    elements.emptyState.hidden = total > 0;
    elements.resultCount.textContent = countLabel(total);

    if (total === 0) renderEmpty(elements.emptyState, emptyMessage());
  }

  function renderGlobal() {
    const groups = searchSectionsSync(state.query, pageKey);
    const grouped = Array.isArray(groups) && groups.length > 0;

    if (!grouped) {
      elements.section.hidden = false;
      renderSearchGroups(elements.searchResults, [], {});
      renderLocal();
      return;
    }

    const total = renderSearchGroups(elements.searchResults, groups, {
      onOpen: openEntry,
      query: state.query,
    });

    elements.section.hidden = true;
    elements.emptyState.hidden = true;
    elements.resultCount.textContent = globalCountLabel(total);
  }

  function render() {
    if (state.query) renderGlobal();
    else {
      elements.section.hidden = false;
      renderSearchGroups(elements.searchResults, [], {});
      renderLocal();
    }
  }

  function syncControls() {
    elements.orderSelect.value = state.order;
    if (hasCategory) elements.categorySelect.value = state.category;
    applyColumns();

    const known = [...elements.decadeSelect.options].some(
      (option) => option.value === state.decade
    );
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

  modal = initModal({ dialog: elements.modal });

  loadState(stateOptions);
  populateOrderOptions({ select: elements.orderSelect, config });
  populateCategoryOptions({
    select: elements.categorySelect,
    group: elements.categoryGroup,
    config,
  });
  renderDecades({ select: elements.decadeSelect, entries });
  renderFigures({ container: elements.figures, entries, nominations, config });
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
initHeaderOffset();
initTooltips();
boot();
