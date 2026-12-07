import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { bestPictures } from "../src/data/bestPictures.js";
import { films } from "../src/data/films.js";
import { actresses } from "../src/data/actresses.js";
import { actors } from "../src/data/actors.js";
import { directors } from "../src/data/directors.js";

const DATASET_URL =
  "https://raw.githubusercontent.com/delventhalz/json-nominations/main/oscar-nominations.json";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const dataDirectory = path.join(projectRoot, "src", "data");
const cachePath = path.join(scriptDirectory, ".cache", "oscar-nominations.json");
const tmdbCachePath = path.join(scriptDirectory, ".cache", "tmdb.json");
const outputPath = path.join(dataDirectory, "filmWins.js");

// Títulos que aparecen con otra forma en el conjunto de datos.
const TITLE_ALIASES = new Map([
  ["around the world in 80 days", "around the world in eighty days"],
  ["my left foot", "my left foot the story of christy brown"],
]);

// Ceremonias posteriores al alcance del conjunto de datos.
const FALLBACK_WINS = new Map([
  [
    "anora|2024",
    [
      "Best Picture",
      "Best Director",
      "Best Actress",
      "Best Original Screenplay",
      "Best Film Editing",
    ],
  ],
  [
    "the brutalist|2024",
    ["Best Actor", "Best Cinematography", "Best Score"],
  ],
  [
    "emilia perez|2024",
    ["Best Supporting Actress", "Best Original Song"],
  ],
  ["a real pain|2024", ["Best Supporting Actor"]],
  [
    "one battle after another|2025",
    [
      "Best Picture",
      "Best Director",
      "Best Supporting Actor",
      "Best Adapted Screenplay",
      "Best Casting",
      "Best Film Editing",
    ],
  ],
  [
    "sinners|2025",
    ["Best Actor", "Best Original Screenplay", "Best Score", "Best Cinematography"],
  ],
  ["hamnet|2025", ["Best Actress"]],
  ["weapons|2025", ["Best Supporting Actress"]],
]);

const CATEGORY_LABELS = new Map([
  ["Best Picture", "Mejor película"],
  ["Unique and Artistic Production", "Mejor película (artístico)"],
  ["Best Director", "Mejor dirección"],
  ["Best Adapted Screenplay", "Mejor guion adaptado"],
  ["Best Original Screenplay", "Mejor guion original"],
  ["Best Original Story", "Mejor historia original"],
  ["Best Film Editing", "Mejor montaje"],
  ["Best Actor", "Mejor actor"],
  ["Best Actress", "Mejor actriz"],
  ["Best Supporting Actor", "Mejor actor de reparto"],
  ["Best Supporting Actress", "Mejor actriz de reparto"],
  ["Best Sound", "Mejor sonido"],
  ["Best Sound Mixing", "Mejor mezcla de sonido"],
  ["Best Sound Editing", "Mejor edición de sonido"],
  ["Best Cinematography", "Mejor fotografía"],
  ["Best Cinematography (Color)", "Mejor fotografía (color)"],
  ["Best Cinematography (Black and White)", "Mejor fotografía (blanco y negro)"],
  ["Best Production Design", "Mejor diseño de producción"],
  ["Best Production Design (Color)", "Mejor diseño de producción (color)"],
  ["Best Production Design (Black and White)", "Mejor diseño de producción (blanco y negro)"],
  ["Best Score", "Mejor banda sonora"],
  ["Best Original Musical/Secondary Score Category", "Mejor banda sonora original"],
  ["Best Costume Design", "Mejor vestuario"],
  ["Best Costume Design (Color)", "Mejor vestuario (color)"],
  ["Best Costume Design (Black and White)", "Mejor vestuario (blanco y negro)"],
  ["Best Original Song", "Mejor canción original"],
  ["Best Makeup and Hairstyling", "Mejor maquillaje y peluquería"],
  ["Best Visual/Special Effects", "Mejores efectos visuales"],
  ["Best Dance Direction", "Mejor dirección de baile"],
  ["Best Assistant Director", "Mejor ayudante de dirección"],
  ["Best International Feature Film", "Mejor película internacional"],
  ["Best Casting", "Mejor casting"],
  ["Best Animated Feature", "Mejor película de animación"],
  ["Best Animated Short", "Mejor cortometraje de animación"],
  ["Best Documentary Feature", "Mejor documental"],
  ["Best Documentary Short", "Mejor cortometraje documental"],
  ["Best Live Action Short (Color)", "Mejor cortometraje de acción real (color)"],
  [
    "Best Live Action Short (Comedy or One Reel or Regular)",
    "Mejor cortometraje de acción real (comedia)",
  ],
  ["Best Live Action Short (Two-Reel or Novelty)", "Mejor cortometraje de acción real"],
]);

function normalizeTitle(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function yearCandidates(year) {
  return [...new Set([year, String(year).split("/")[0]])];
}

async function readJson(cachePath) {
  return JSON.parse(await fs.readFile(cachePath, "utf8"));
}

async function readDataset() {
  try {
    return await readJson(cachePath);
  } catch {
    const response = await fetch(DATASET_URL);

    if (!response.ok) {
      throw new Error(`No se pudo descargar el conjunto de datos (${response.status}).`);
    }

    const contents = await response.text();
    await fs.mkdir(path.dirname(cachePath), { recursive: true });
    await fs.writeFile(cachePath, contents);
    return JSON.parse(contents);
  }
}

async function readTmdbCache() {
  try {
    const cache = await readJson(tmdbCachePath);
    return cache.movies ?? {};
  } catch {
    return {};
  }
}

function buildWinsIndex(entries) {
  const winsByKey = new Map();
  const yearsByTitle = new Map();
  const nominatedKeys = new Set();

  for (const entry of entries) {
    const titles = new Set((entry.movies ?? []).map((movie) => movie.title));

    for (const title of titles) {
      const normalized = normalizeTitle(title);
      nominatedKeys.add(`${normalized}|${entry.year}`);

      if (!entry.won) continue;

      const key = `${normalized}|${entry.year}`;
      const categories = winsByKey.get(key) ?? [];

      if (!categories.includes(entry.category)) categories.push(entry.category);
      winsByKey.set(key, categories);

      if (!yearsByTitle.has(normalized)) yearsByTitle.set(normalized, []);
      const known = yearsByTitle.get(normalized);
      if (!known.some((match) => match.year === entry.year)) {
        known.push({ year: entry.year, categories: winsByKey.get(key) });
      }
    }
  }

  return { winsByKey, yearsByTitle, nominatedKeys };
}

function lookupWins(index, title, years) {
  const normalized = normalizeTitle(title);

  for (const year of years) {
    const categories = index.winsByKey.get(`${normalized}|${year}`);
    if (categories) return categories;
  }

  for (const year of years) {
    const alias = TITLE_ALIASES.get(normalized);
    if (!alias) continue;

    const categories = index.winsByKey.get(`${alias}|${year}`);
    if (categories) return categories;
  }

  return null;
}

function lookupByTitleOnly(index, title) {
  const matches = index.yearsByTitle.get(normalizeTitle(title));
  return matches?.length === 1 ? matches[0].categories : null;
}

function lookupFallback(title, years) {
  const normalized = normalizeTitle(title);

  for (const year of years) {
    const categories = FALLBACK_WINS.get(`${normalized}|${year}`);
    if (categories) return categories;
  }

  return null;
}

function buildSpanishIndex(tmdbMovies) {
  const index = new Map();

  const remember = (spanishTitle, year, originalTitle) => {
    if (!spanishTitle || !originalTitle || !year) return;
    const key = `${normalizeTitle(spanishTitle)}|${year}`;
    if (!index.has(key)) index.set(key, originalTitle);
  };

  for (const [key, movie] of Object.entries(tmdbMovies)) {
    const year = key.slice(key.lastIndexOf("|") + 1);
    const originalTitle = movie.originalTitle ?? key.slice(0, key.lastIndexOf("|"));
    remember(movie.title, year, originalTitle);
  }

  for (const [key, film] of Object.entries(films)) {
    const year = key.slice(key.lastIndexOf("|") + 1);
    remember(film.title, year, key.slice(0, key.lastIndexOf("|")));
  }

  return index;
}

function createCollector() {
  const candidates = new Map();

  return {
    add(poster, title, year) {
      if (!poster || !title || !year) return;
      if (!candidates.has(poster)) candidates.set(poster, new Set());
      candidates.get(poster).add(`${title}\u0000${year}`);
    },
    entries() {
      return [...candidates.entries()].map(([poster, values]) => [
        poster,
        [...values].map((value) => {
          const [title, year] = value.split("\u0000");
          return { title, year };
        }),
      ]);
    },
  };
}

function collectCandidates(tmdbMovies, spanishIndex) {
  const collector = createCollector();

  for (const [key, film] of Object.entries(films)) {
    if (!film?.poster) continue;
    const separator = key.lastIndexOf("|");
    collector.add(film.poster, key.slice(0, separator), key.slice(separator + 1));
  }

  for (const film of bestPictures) {
    if (!film.poster) continue;
    collector.add(film.poster, film.originalTitle ?? film.name, film.year);
    collector.add(film.poster, film.name, film.year);
  }

  for (const [key, movie] of Object.entries(tmdbMovies)) {
    if (!movie?.poster) continue;
    const separator = key.lastIndexOf("|");
    const year = key.slice(separator + 1);
    collector.add(movie.poster, movie.originalTitle ?? key.slice(0, separator), year);
  }

  for (const people of [actresses, actors, directors]) {
    for (const entry of people) {
      for (const award of entry.awards) {
        for (const film of award.films ?? []) {
          if (typeof film === "string" || !film?.poster) continue;

          collector.add(film.poster, film.title, award.year);

          const originalTitle = spanishIndex.get(
            `${normalizeTitle(film.title)}|${award.year}`
          );
          if (originalTitle) collector.add(film.poster, originalTitle, award.year);
        }
      }
    }
  }

  return collector.entries();
}

function resolvePoster(index, candidates) {
  for (const candidate of candidates) {
    const categories = lookupWins(index, candidate.title, yearCandidates(candidate.year));
    if (categories) return { categories, via: "exact" };
  }

  for (const candidate of candidates) {
    const categories = lookupFallback(candidate.title, yearCandidates(candidate.year));
    if (categories) return { categories, via: "fallback" };
  }

  for (const candidate of candidates) {
    const categories = lookupByTitleOnly(index, candidate.title);
    if (categories) return { categories, via: "title" };
  }

  return null;
}

function collectUsedPosters() {
  const used = new Set();

  for (const film of bestPictures) if (film.poster) used.add(film.poster);

  for (const people of [actresses, actors, directors]) {
    for (const entry of people) {
      for (const award of entry.awards) {
        for (const film of award.films ?? []) {
          if (typeof film !== "string" && film?.poster) used.add(film.poster);
        }
      }
    }
  }

  return used;
}

async function main() {
  const [dataset, tmdbMovies] = await Promise.all([readDataset(), readTmdbCache()]);
  const index = buildWinsIndex(dataset);
  const spanishIndex = buildSpanishIndex(tmdbMovies);
  const candidates = collectCandidates(tmdbMovies, spanishIndex);

  const unknownCategories = new Set();
  const filmWins = {};
  const candidatesByKey = new Map(candidates);

  for (const [poster, posterCandidates] of candidates) {
    const result = resolvePoster(index, posterCandidates);
    if (!result) continue;

    for (const category of result.categories) {
      if (!CATEGORY_LABELS.has(category)) unknownCategories.add(category);
    }

    filmWins[poster] = [...new Set(result.categories)].map(
      (category) => CATEGORY_LABELS.get(category) ?? category
    );
  }

  if (unknownCategories.size > 0) {
    throw new Error(`Categorías sin traducción: ${[...unknownCategories].join(", ")}`);
  }

  const usedPosters = collectUsedPosters();
  const withoutWins = [];
  const unknown = [];

  for (const poster of usedPosters) {
    if (filmWins[poster]) continue;

    const posterCandidates = candidatesByKey.get(poster) ?? [];
    const nominated = posterCandidates.some((candidate) =>
      yearCandidates(candidate.year).some((year) =>
        index.nominatedKeys.has(`${normalizeTitle(candidate.title)}|${year}`)
      )
    );

    if (nominated) withoutWins.push(poster);
    else unknown.push(poster);
  }

  for (const film of bestPictures) {
    if (!filmWins[film.poster]) {
      throw new Error(`Sin datos de estatuillas para ${film.name} (${film.year}).`);
    }
  }

  const sorted = Object.fromEntries(
    Object.entries(filmWins).sort(([a], [b]) => a.localeCompare(b))
  );

  const content = `// Generado por scripts/build-film-wins.mjs. No editar a mano.\n// Fuente: delventhalz/json-nominations (MIT) y respaldo para 2024 y 2025.\n\nexport const filmWins = ${JSON.stringify(
    sorted,
    null,
    2
  )};\n`;

  await fs.writeFile(outputPath, content);

  const totalWins = Object.values(sorted).reduce((sum, list) => sum + list.length, 0);

  console.log(`Películas con estatuillas: ${Object.keys(sorted).length}`);
  console.log(`Estatuillas sumadas: ${totalWins}`);
  console.log(`Nominadas sin premios: ${withoutWins.length}`);

  if (unknown.length > 0) {
    console.log(`Sin resolver (${unknown.length}):`);
    console.log(`  ${unknown.join("\n  ")}`);
  }

  console.log(`Archivo: ${path.relative(projectRoot, outputPath)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
