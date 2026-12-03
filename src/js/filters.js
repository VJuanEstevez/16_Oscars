export function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function lastName(person) {
  const parts = person.name.split(" ");
  return parts[parts.length - 1];
}

export function latestYear(person) {
  const years = person.awards.map((award) => parseInt(award.year, 10));
  return Math.max(...years);
}

export function decadeOf(year) {
  return String(Math.floor(parseInt(year, 10) / 10) * 10);
}

export function allDecades(people) {
  const decades = new Set();

  people.forEach((person) => {
    person.awards.forEach((award) => decades.add(decadeOf(award.year)));
  });

  return [...decades].sort((a, b) => a.localeCompare(b, "es"));
}

export function countCategories(person) {
  return {
    lead: person.awards.filter((award) => award.category === "lead").length,
    supporting: person.awards.filter((award) => award.category === "supporting").length
  };
}

function matchesQuery(person, query) {
  if (!query) return true;

  const needle = normalize(query);

  if (normalize(person.name).includes(needle)) return true;

  return person.awards.some((award) =>
    award.films.some((film) => normalize(film.title).includes(needle))
  );
}

function matchesCategory(person, category) {
  if (category === "all") return true;
  return person.awards.some((award) => award.category === category);
}

function matchesDecade(person, decade) {
  if (decade === "all") return true;
  return person.awards.some((award) => decadeOf(award.year) === decade);
}

export function filterPeople(people, { query, category, decade }) {
  return people.filter(
    (person) =>
      matchesQuery(person, query) && matchesCategory(person, category) && matchesDecade(person, decade)
  );
}

const comparators = {
  alphabetical: (a, b) => lastName(a).localeCompare(lastName(b), "es"),
  awards: (a, b) => b.awards.length - a.awards.length || lastName(a).localeCompare(lastName(b), "es"),
  recent: (a, b) => latestYear(b) - latestYear(a) || lastName(a).localeCompare(lastName(b), "es")
};

export function sortPeople(people, order) {
  return people.slice().sort(comparators[order] ?? comparators.alphabetical);
}
