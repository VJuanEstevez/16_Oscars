import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { actresses } from "../src/data/actresses.js";
import { actors } from "../src/data/actors.js";
import { directorNominations } from "../src/data/directorNominations.js";
import { directors } from "../src/data/directors.js";
import { films } from "../src/data/films.js";
import { nominations } from "../src/data/nominations.js";
import { createTmdbClient, mapLimit, readCredentials } from "./lib/tmdb.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const dataDirectory = path.join(projectRoot, "src", "data");
const cachePath = path.join(scriptDirectory, ".cache", "tmdb.json");
const outputPath = path.join(dataDirectory, "synopses.js");

const filmRecords = new Map();

function addFilm(poster, title, year, originalTitle = null) {
  if (!poster || filmRecords.has(poster)) return;
  filmRecords.set(poster, { title, year, originalTitle });
}

for (const [key, film] of Object.entries(films)) {
  const separator = key.lastIndexOf("|");
  addFilm(film.poster, film.title, key.slice(separator + 1), key.slice(0, separator));
}

for (const list of [actresses, actors, directors]) {
  for (const person of list) {
    for (const award of person.awards) {
      for (const film of award.films) {
        addFilm(film.poster, film.title, award.year);
      }
    }
  }
}

for (const [key, group] of Object.entries(nominations)) {
  const year = key.split("|").at(-1);

  for (const nominee of group.nominees) {
    for (const film of nominee.films) {
      if (typeof film === "string") {
        const info = films[`${film}|${year}`];
        if (info) addFilm(info.poster, info.title, year, film);
      } else {
        addFilm(film.poster, film.title, year);
      }
    }
  }
}

for (const [key, group] of Object.entries(directorNominations)) {
  const year = key.split("|").at(-1);

  for (const nominee of group.nominees) {
    for (const film of [...(nominee.films ?? []), ...(nominee.winningFilms ?? [])]) {
      addFilm(film.poster, film.title, year);
    }
  }
}

async function main() {
  const credentials = await readCredentials(path.join(projectRoot, ".env"));
  const tmdb = await createTmdbClient({ ...credentials, cachePath });
  const entries = [...filmRecords.entries()];

  console.log(`Películas con póster: ${entries.length}`);

  let resolved = 0;
  const results = await mapLimit(entries, tmdb.concurrency, async ([poster, record]) => {
    try {
      const result = await tmdb.resolveMovie(record.originalTitle ?? record.title, record.year, {
        expectedPoster: poster,
      });

      resolved += 1;
      if (resolved % 50 === 0) console.log(`  ${resolved}/${entries.length} películas`);

      return [poster, result.overview];
    } catch (error) {
      console.error(`  ${record.title} (${record.year}): ${error.message}`);
      return [poster, ""];
    }
  });

  await tmdb.save();

  const synopses = Object.fromEntries(
    results.filter(([, overview]) => overview).sort(([a], [b]) => a.localeCompare(b))
  );

  const content = `// Generado por scripts/build-synopses.mjs. No editar a mano.\n\nexport const synopses = ${JSON.stringify(
    synopses,
    null,
    2
  )};\n`;

  await fs.writeFile(outputPath, content);

  console.log(
    `Sinopsis generadas: ${Object.keys(synopses).length}/${entries.length}. Archivo: ${path.relative(
      projectRoot,
      outputPath
    )}`
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
