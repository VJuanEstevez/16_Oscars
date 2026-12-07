import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { bestPictures } from "../src/data/bestPictures.js";

const DATASET_URL =
  "https://raw.githubusercontent.com/delventhalz/json-nominations/main/oscar-nominations.json";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const dataDirectory = path.join(projectRoot, "src", "data");
const cachePath = path.join(scriptDirectory, ".cache", "oscar-nominations.json");
const outputPath = path.join(dataDirectory, "filmWins.js");

// Títulos que aparecen con otra forma en el conjunto de datos.
const TITLE_ALIASES = new Map([
  ["around the world in 80 days", "around the world in eighty days"],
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
]);

const CATEGORY_LABELS = new Map([
  ["Best Picture", "Mejor película"],
  ["Best Director", "Mejor dirección"],
  ["Best Adapted Screenplay", "Mejor guion adaptado"],
  ["Best Film Editing", "Mejor montaje"],
  ["Best Actor", "Mejor actor"],
  ["Best Sound Mixing", "Mejor sonido"],
  ["Best Cinematography (Color)", "Mejor fotografía (color)"],
  ["Best Production Design (Color)", "Mejor diseño de producción (color)"],
  ["Best Supporting Actor", "Mejor actor de reparto"],
  ["Best Original Screenplay", "Mejor guion original"],
  ["Best Score", "Mejor banda sonora"],
  ["Best Costume Design (Color)", "Mejor vestuario (color)"],
  ["Best Supporting Actress", "Mejor actriz de reparto"],
  ["Best Actress", "Mejor actriz"],
  ["Best Original Musical/Secondary Score Category", "Mejor banda sonora original"],
  ["Best Production Design (Black and White)", "Mejor diseño de producción (blanco y negro)"],
  ["Best Visual/Special Effects", "Mejores efectos visuales"],
  ["Best Cinematography (Black and White)", "Mejor fotografía (blanco y negro)"],
  ["Best Original Song", "Mejor canción original"],
  ["Best Makeup and Hairstyling", "Mejor maquillaje y peluquería"],
  ["Best Sound Editing", "Mejor edición de sonido"],
  ["Best Original Story", "Mejor historia original"],
  ["Best Costume Design (Black and White)", "Mejor vestuario (blanco y negro)"],
  ["Best Dance Direction", "Mejor dirección de baile"],
  ["Best International Feature Film", "Mejor película internacional"],
  ["Best Casting", "Mejor casting"],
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
  return [...new Set([year, year.split("/")[0]])];
}

async function readDataset() {
  try {
    const cached = await fs.readFile(cachePath, "utf8");
    return JSON.parse(cached);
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

function buildWinsIndex(entries) {
  const winsByKey = new Map();
  const yearsByTitle = new Map();
  const seenByKey = new Map();

  for (const entry of entries) {
    if (!entry.won) continue;

    const titles = new Set((entry.movies ?? []).map((movie) => movie.title));

    for (const title of titles) {
      const normalized = normalizeTitle(title);
      const key = `${normalized}|${entry.year}`;

      if (!seenByKey.has(key)) seenByKey.set(key, new Set());
      const seen = seenByKey.get(key);
      if (seen.has(entry.category)) continue;

      seen.add(entry.category);
      if (!winsByKey.has(key)) winsByKey.set(key, []);
      winsByKey.get(key).push(entry.category);
    }
  }

  for (const [key, categories] of winsByKey) {
    const separator = key.lastIndexOf("|");
    const title = key.slice(0, separator);
    const year = key.slice(separator + 1);

    if (!yearsByTitle.has(title)) yearsByTitle.set(title, []);
    yearsByTitle.get(title).push({ year, categories });
  }

  return { winsByKey, yearsByTitle };
}

function resolveWins(film, index) {
  const titles = [...new Set([film.originalTitle, film.name].filter(Boolean).map(normalizeTitle))];
  const years = yearCandidates(film.year);

  for (const title of titles) {
    for (const year of years) {
      const key = `${title}|${year}`;
      if (index.winsByKey.has(key)) {
        return { categories: index.winsByKey.get(key), via: "exact" };
      }
    }
  }

  for (const title of titles) {
    const alias = TITLE_ALIASES.get(title);
    if (!alias) continue;

    for (const year of years) {
      const key = `${alias}|${year}`;
      if (index.winsByKey.has(key)) {
        return { categories: index.winsByKey.get(key), via: "alias" };
      }
    }
  }

  for (const title of titles) {
    const matches = index.yearsByTitle.get(title);
    if (matches?.length === 1) {
      return { categories: matches[0].categories, via: "title" };
    }
  }

  const fallback =
    FALLBACK_WINS.get(`${normalizeTitle(film.originalTitle ?? film.name)}|${film.year}`) ??
    FALLBACK_WINS.get(`${normalizeTitle(film.name)}|${film.year}`);

  if (fallback != null) return { categories: fallback, via: "fallback" };

  return null;
}

async function main() {
  const dataset = await readDataset();
  const index = buildWinsIndex(dataset);
  const resolved = [];

  for (const film of bestPictures) {
    const result = resolveWins(film, index);

    if (!result) {
      throw new Error(`Sin datos de estatuillas para ${film.name} (${film.year}).`);
    }

    resolved.push({ poster: film.poster, name: film.name, year: film.year, ...result });
  }

  const missingPosters = resolved.filter((film) => !film.poster);

  if (missingPosters.length > 0) {
    throw new Error(`Películas sin póster: ${missingPosters.map((film) => film.name).join(", ")}`);
  }

  const unknownCategories = new Set();

  for (const film of resolved) {
    for (const category of film.categories) {
      if (!CATEGORY_LABELS.has(category)) unknownCategories.add(category);
    }
  }

  if (unknownCategories.size > 0) {
    throw new Error(`Categorías sin traducción: ${[...unknownCategories].join(", ")}`);
  }

  const filmWins = Object.fromEntries(
    resolved
      .map((film) => [
        film.poster,
        film.categories.map((category) => CATEGORY_LABELS.get(category)),
      ])
      .sort(([a], [b]) => a.localeCompare(b))
  );

  const content = `// Generado por scripts/build-film-wins.mjs. No editar a mano.\n// Fuente: delventhalz/json-nominations (MIT) y respaldo para 2024 y 2025.\n\nexport const filmWins = ${JSON.stringify(
    filmWins,
    null,
    2
  )};\n`;

  await fs.writeFile(outputPath, content);

  const totalWins = resolved.reduce((sum, film) => sum + film.categories.length, 0);
  const viaFallback = resolved.filter((film) => film.via === "fallback").length;
  const nonExact = resolved.filter((film) => film.via !== "exact");

  console.log(`Películas resueltas: ${resolved.length}/${bestPictures.length}`);
  const minimum = Math.min(...resolved.map((film) => film.categories.length));
  const maximum = Math.max(...resolved.map((film) => film.categories.length));

  console.log(`Estatuillas sumadas: ${totalWins} (mínimo ${minimum}, máximo ${maximum})`);
  if (viaFallback > 0) console.log(`Resueltas con respaldo manual: ${viaFallback}`);
  if (nonExact.length > 0) {
    console.log(
      `Coincidencias no exactas: ${nonExact
        .map((film) => `${film.name} (${film.year}) → ${film.categories.length} [${film.via}]`)
        .join(", ")}`
    );
  }
  console.log(`Archivo: ${path.relative(projectRoot, outputPath)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
