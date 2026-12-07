export function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function lastName(entry) {
  const parts = entry.name.split(" ");
  return parts[parts.length - 1];
}

const LEADING_ARTICLE = /^(?:el|la|los|las|un|una|unos|unas|the|a|an)\s+/;
const LEADING_PUNCTUATION = /^[^a-z0-9]+/;

function titleKey(entry) {
  return normalize(entry.name)
    .replace(LEADING_PUNCTUATION, "")
    .replace(LEADING_ARTICLE, "")
    .replace(LEADING_PUNCTUATION, "");
}

export function entrySortKey(entry, config) {
  return config.kind === "film" ? titleKey(entry) : normalize(lastName(entry));
}

export function latestYear(entry) {
  const years = entry.awards.map((award) => parseInt(award.year, 10));
  return Math.max(...years);
}

export function earliestYear(entry) {
  const years = entry.awards.map((award) => parseInt(award.year, 10));
  return Math.min(...years);
}

export function decadeOf(year) {
  return String(Math.floor(parseInt(year, 10) / 10) * 10);
}

export function allDecades(entries) {
  const decades = new Set();

  entries.forEach((entry) => {
    entry.awards.forEach((award) => decades.add(decadeOf(award.year)));
  });

  return [...decades].sort((a, b) => a.localeCompare(b, "es"));
}

function filmTitle(film) {
  return typeof film === "string" ? film : film.title;
}

function matchesQuery(entry, query, config) {
  if (!query) return true;

  const needle = normalize(query);

  if (normalize(entry.name).includes(needle)) return true;

  if (entry.composer && normalize(entry.composer).includes(needle)) return true;

  if (config.kind === "film" && entry.originalTitle) {
    if (normalize(entry.originalTitle).includes(needle)) return true;
  }

  return entry.awards.some((award) =>
    (award.films ?? []).some((film) => normalize(filmTitle(film)).includes(needle))
  );
}

function matchesCategory(entry, category) {
  if (category === "all") return true;
  return entry.awards.some((award) => award.category === category);
}

function matchesDecade(entry, decade) {
  if (decade === "all") return true;
  return entry.awards.some((award) => decadeOf(award.year) === decade);
}

export function filterPeople(entries, { query, category, decade }, config) {
  return entries.filter(
    (entry) =>
      matchesQuery(entry, query, config) &&
      matchesCategory(entry, category) &&
      matchesDecade(entry, decade)
  );
}

const comparators = {
  alphabetical: (a, b, config) =>
    entrySortKey(a, config).localeCompare(entrySortKey(b, config), "es"),
  awards: (a, b, config) =>
    b.awards.length - a.awards.length ||
    entrySortKey(a, config).localeCompare(entrySortKey(b, config), "es"),
  recent: (a, b, config) =>
    latestYear(b) - latestYear(a) ||
    entrySortKey(a, config).localeCompare(entrySortKey(b, config), "es"),
  oldest: (a, b, config) =>
    earliestYear(a) - earliestYear(b) ||
    entrySortKey(a, config).localeCompare(entrySortKey(b, config), "es"),
};

export function sortPeople(entries, order, config) {
  const comparator = comparators[order] ?? comparators.alphabetical;
  return entries.slice().sort((a, b) => comparator(a, b, config));
}
