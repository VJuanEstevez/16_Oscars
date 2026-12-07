// Renderiza los grupos de resultados de la búsqueda global.
import { createCard } from "./ui.js";

const GROUP_LIST_CLASS = "winner-list";

function groupHeading(group) {
  const heading = document.createElement("h2");
  heading.className = "section-title search-group-title";

  const name = document.createElement("span");
  name.className = "search-group-name";
  name.textContent = group.config.sectionTitle;

  const count = document.createElement("span");
  count.className = "search-group-count";
  count.textContent = countLabel(group.total, group.config.nouns);

  heading.append(name, count);
  return heading;
}

function countLabel(total, nouns) {
  if (total === 0) return "sin resultados";
  return total === 1 ? `1 ${nouns[0]}` : `${total} ${nouns[1]}`;
}

function groupMoreLink(group, query) {
  const wrapper = document.createElement("p");
  wrapper.className = "search-group-more";

  const url = new URL(group.config.href, window.location.href);
  url.searchParams.set("q", query);

  const link = document.createElement("a");
  link.className = "search-group-link";
  link.href = `${url.pathname}${url.search}`;
  link.textContent = `Ver los ${group.total}`;

  wrapper.appendChild(link);
  return wrapper;
}

function createGroup(group, query, onOpen) {
  const section = document.createElement("section");
  section.className = "search-group";
  section.dataset.section = group.key;

  const list = document.createElement("div");
  list.className = GROUP_LIST_CLASS;
  group.entries.forEach((entry) => {
    list.appendChild(
      createCard(entry, (item, image) => onOpen(item, image, group.key), group.config)
    );
  });

  section.append(groupHeading(group), list);

  if (group.limited && !group.isCurrent) {
    section.appendChild(groupMoreLink(group, query));
  }

  return section;
}

export function renderSearchGroups(container, groups, { onOpen, query }) {
  if (!groups || groups.length === 0) {
    container.hidden = true;
    container.replaceChildren();
    return 0;
  }

  const fragment = document.createDocumentFragment();
  groups.forEach((group) => fragment.appendChild(createGroup(group, query, onOpen)));

  container.replaceChildren(fragment);
  container.hidden = false;
  return groups.reduce((total, group) => total + group.total, 0);
}
