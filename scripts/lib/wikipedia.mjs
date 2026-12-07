const USER_AGENT = "OscarsDataBuilder/1.0 (script de datos del repositorio)";

const ENTITIES = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: " ",
  quot: '"',
};

export function decodeHtml(value) {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match)
    .replace(/\[\s*(?:\d+|[a-z])\s*\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractWikitables(html) {
  return [...html.matchAll(/<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>[\s\S]*?<\/table>/g)].map(
    (match) => match[0]
  );
}

function extractRows(table) {
  return [...table.matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/g)].map((match) => match[0]);
}

function tableHeader(table) {
  return decodeHtml(extractRows(table)[0] ?? "");
}

function normalizeYear(value, canonicalYears) {
  const match = value.match(/(\d{4})(?:\s*\/\s*(\d{2,4}))?/);
  if (!match) return null;

  if (!match[2]) {
    return canonicalYears.has(match[1]) ? match[1] : null;
  }

  const suffix = match[2].length === 2 ? match[2] : match[2].slice(-2);
  const year = `${match[1]}/${suffix}`;
  return canonicalYears.has(year) ? year : null;
}

function rowCells(row) {
  return [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)]
    .map((match) => decodeHtml(match[1]))
    .filter(Boolean);
}

function rowHeaderYear(row, canonicalYears) {
  const headers = [...row.matchAll(/<th([^>]*)>([\s\S]*?)<\/th>/g)];

  for (const [, attributes, content] of headers) {
    if (/scope="col"/.test(attributes)) continue;

    const year = normalizeYear(decodeHtml(content), canonicalYears);
    if (year) return year;
  }

  return null;
}

function isWinnerRow(row) {
  return /#FAEB86/i.test(row);
}

function splitDirectors(name) {
  return name
    .split(/\s+(?:&|and)\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);
}

function addGroup(groups, year) {
  if (!groups.has(year)) groups.set(year, { nominees: [] });
  return groups.get(year);
}

function addNominee(group, name) {
  let nominee = group.nominees.find((entry) => entry.name === name);

  if (!nominee) {
    nominee = { name, films: [], winningFilms: [], winner: false };
    group.nominees.push(nominee);
  }

  return nominee;
}

function addFilm(nominee, film, winning) {
  if (!nominee.films.includes(film)) nominee.films.push(film);
  if (winning && !nominee.winningFilms.includes(film)) nominee.winningFilms.push(film);
}

function parseDirectorTable(table, groups, canonicalYears) {
  let currentYear = null;
  let lastNominee = null;

  for (const row of extractRows(table)) {
    const year = rowHeaderYear(row, canonicalYears);

    if (year) {
      currentYear = year;
      lastNominee = null;
    }

    const cells = rowCells(row);
    if (!cells.length || !currentYear) continue;

    const group = addGroup(groups, currentYear);
    const winner = isWinnerRow(row);

    if (cells.length === 1 && lastNominee) {
      addFilm(lastNominee, cells[0], winner);
      if (winner) lastNominee.winner = true;
      continue;
    }

    const rawName = cells[0]
      .replace(/\s*\((?:Dramatic|Comedy) Picture\)/i, "")
      .replace(/\s*\(Write-in\)/i, "")
      .replace(/\s*\[[^\]]*\]/g, "")
      .trim();

    for (const name of splitDirectors(rawName)) {
      const nominee = addNominee(group, name);
      for (const film of cells.slice(1)) addFilm(nominee, film, winner);
      if (winner) nominee.winner = true;
      lastNominee = nominee;
    }
  }
}

function parsePictureTable(table, groups, canonicalYears) {
  let currentYear = null;

  for (const row of extractRows(table)) {
    const year = rowHeaderYear(row, canonicalYears);

    if (year) currentYear = year;

    const cells = rowCells(row);
    if (!cells.length || !currentYear) continue;

    const title = cells[0];
    const group = addGroup(groups, currentYear);
    const winner = isWinnerRow(row);
    let nominee = group.nominees.find((entry) => entry.title === title);

    if (!nominee) {
      nominee = { title, winner: false };
      group.nominees.push(nominee);
    }

    if (winner) nominee.winner = true;
  }
}

function parseNominations(html, canonicalYears, matcher, parser) {
  const groups = new Map();

  for (const table of extractWikitables(html)) {
    if (!matcher(tableHeader(table))) continue;
    parser(table, groups, canonicalYears);
  }

  return groups;
}

export async function fetchWikipediaPage(page) {
  const response = await fetch(`https://en.wikipedia.org/wiki/${page}`, {
    headers: { "user-agent": USER_AGENT },
  });

  if (!response.ok) {
    throw new Error(`Wikipedia respondió ${response.status} para ${page}`);
  }

  return response.text();
}

export function parseDirectorNominations(html, canonicalYears) {
  return parseNominations(
    html,
    canonicalYears,
    (header) => /Director/.test(header) && /Film/.test(header) && /Year/.test(header) && !/Age/.test(header),
    parseDirectorTable
  );
}

export function parsePictureNominations(html, canonicalYears) {
  return parseNominations(
    html,
    canonicalYears,
    (header) => /Year of film release/.test(header) && /Film/.test(header),
    parsePictureTable
  );
}
