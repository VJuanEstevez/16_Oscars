// Poblado de las cifras de cabecera y de los selects de filtrado.
import { allDecades } from "./filters.js";

const FILTER_SEPARATOR = " · ";

function yearNumber(year) {
  return parseInt(year, 10);
}

export function renderFigures({ container, entries, nominations, config }) {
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

  container.replaceChildren(fragment);
}

export function renderDecades({ select, entries }) {
  const options = [{ value: "all", label: "Todas" }].concat(
    allDecades(entries).map((decade) => ({ value: decade, label: `${decade}s` }))
  );

  const nodes = options.map(({ value, label }) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
  });

  select.replaceChildren(...nodes);
}

export function populateOrderOptions({ select, config }) {
  const nodes = config.orders.map((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = config.orderLabels[value] ?? value;
    return option;
  });

  select.replaceChildren(...nodes);
}

export function populateCategoryOptions({ select, group, config }) {
  if (config.categories.length === 0) {
    group.hidden = true;
    return;
  }

  const nodes = config.categories.map((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = config.categoryLabels[value] ?? value;
    return option;
  });

  select.replaceChildren(...nodes);
}
