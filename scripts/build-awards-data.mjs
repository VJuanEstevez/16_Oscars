import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { films } from "../src/data/films.js";
import { nominations } from "../src/data/nominations.js";
import { photos } from "../src/data/photos.js";
import { createTmdbClient, mapLimit, readCredentials } from "./lib/tmdb.mjs";
import {
  fetchWikipediaPage,
  parseDirectorNominations,
  parsePictureNominations,
} from "./lib/wikipedia.mjs";
import { assertCritical, buildValidationReport, formatValidationReport } from "./lib/validate.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const dataDirectory = path.join(projectRoot, "src", "data");
const cachePath = path.join(scriptDirectory, ".cache", "tmdb.json");
const reportPath = path.join(scriptDirectory, "data-report.md");

function toYearNumber(year) {
  return Number(year.split("/")[0]);
}

function buildEditionMap() {
  const editions = new Map();

  for (const [key, group] of Object.entries(nominations)) {
    const year = key.split("|")[2];
    if (!editions.has(year)) editions.set(year, group.edition);
  }

  return new Map([...editions.entries()].sort((a, b) => a[1] - b[1]));
}

function sortNominations(groups) {
  return new Map(
    [...groups.entries()].sort((a, b) => toYearNumber(a[0]) - toYearNumber(b[0]))
  );
}

function sortedWinnersFirst(nominees) {
  return [...nominees].sort((a, b) => Number(b.winner) - Number(a.winner));
}

async function writeModule(fileName, exportName, value) {
  const outputPath = path.join(dataDirectory, fileName);
  const content = `// Generado por scripts/build-awards-data.mjs. No editar a mano.\n\nexport const ${exportName} = ${JSON.stringify(
    value,
    null,
    2
  )};\n`;
  await fs.writeFile(outputPath, content);
  return outputPath;
}

async function main() {
  const editionByYear = buildEditionMap();
  const canonicalYears = new Set(editionByYear.keys());

  console.log(`Ceremonias canónicas: ${canonicalYears.size}`);

  const [directorHtml, pictureHtml] = await Promise.all([
    fetchWikipediaPage("Academy_Award_for_Best_Director"),
    fetchWikipediaPage("Academy_Award_for_Best_Picture"),
  ]);

  const directorGroups = sortNominations(
    parseDirectorNominations(directorHtml, canonicalYears)
  );
  const pictureGroups = sortNominations(parsePictureNominations(pictureHtml, canonicalYears));

  console.log(
    `Wikipedia: ${directorGroups.size} ceremonias de dirección y ${pictureGroups.size} de película`
  );

  const credentials = await readCredentials(path.join(projectRoot, ".env"));
  const tmdb = await createTmdbClient({ ...credentials, cachePath });

  const filmKeys = new Map();
  const directorNames = new Set();

  for (const [year, group] of directorGroups) {
    for (const nominee of group.nominees) {
      directorNames.add(nominee.name);
      for (const film of nominee.films) filmKeys.set(`${film}|${year}`, { film, year });
    }
  }

  for (const [year, group] of pictureGroups) {
    for (const nominee of group.nominees) {
      filmKeys.set(`${nominee.title}|${year}`, { film: nominee.title, year });
    }
  }

  console.log(
    `Resolviendo ${filmKeys.size} películas y ${directorNames.size} directores con TMDB…`
  );

  let resolvedFilms = 0;
  const filmResults = new Map(
    await mapLimit([...filmKeys.entries()], tmdb.concurrency, async ([key, { film, year }]) => {
      const existing = films[key];
      let result;

      if (existing) {
        result = {
          title: existing.title,
          originalTitle: film,
          poster: existing.poster ?? null,
          releaseYear: null,
          match: "catalog",
        };
      } else {
        result = await tmdb.resolveMovie(film, year);
      }

      resolvedFilms += 1;
      if (resolvedFilms % 50 === 0) console.log(`  ${resolvedFilms}/${filmKeys.size} películas`);

      return [key, result];
    })
  );

  let resolvedPeople = 0;
  const personResults = new Map(
    await mapLimit([...directorNames], tmdb.concurrency, async (name) => {
      const existing = photos[name];
      const result = existing
        ? { name, photo: existing, match: "catalog" }
        : await tmdb.resolvePerson(name);

      resolvedPeople += 1;
      if (resolvedPeople % 50 === 0) {
        console.log(`  ${resolvedPeople}/${directorNames.size} directores`);
      }

      return [name, result];
    })
  );

  await tmdb.save();

  function filmInfo(title, year) {
    return filmResults.get(`${title}|${year}`) ?? {
      title,
      originalTitle: title,
      poster: null,
      match: "missing",
    };
  }

  const directorAwards = new Map();

  for (const [year, group] of directorGroups) {
    for (const nominee of group.nominees) {
      if (!nominee.winner) continue;

      if (!directorAwards.has(nominee.name)) directorAwards.set(nominee.name, []);
      const awards = directorAwards.get(nominee.name);
      if (awards.some((award) => award.year === year)) continue;

      awards.push({
        category: "director",
        year,
        films: nominee.films.map((film) => {
          const info = filmInfo(film, year);
          return { title: info.title, poster: info.poster };
        }),
      });
    }
  }

  const directors = [...directorAwards.entries()]
    .map(([name, awards]) => ({
      name,
      photo: personResults.get(name)?.photo ?? null,
      awards: awards.sort((a, b) => toYearNumber(a.year) - toYearNumber(b.year)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  const directorNominations = {};

  for (const [year, group] of directorGroups) {
    directorNominations[`directors|director|${year}`] = {
      edition: editionByYear.get(year),
      nominees: sortedWinnersFirst(group.nominees).map((nominee) => ({
        name: nominee.name,
        photo: personResults.get(nominee.name)?.photo ?? null,
        films: nominee.films.map((film) => {
          const info = filmInfo(film, year);
          return { title: info.title, poster: info.poster };
        }),
        ...(nominee.winner && {
          winningFilms: nominee.winningFilms.map((film) => {
            const info = filmInfo(film, year);
            return { title: info.title, poster: info.poster };
          }),
        }),
        winner: nominee.winner,
      })),
    };
  }

  const bestPictures = [];

  for (const [year, group] of pictureGroups) {
    for (const nominee of group.nominees) {
      if (!nominee.winner) continue;
      const info = filmInfo(nominee.title, year);

      bestPictures.push({
        name: info.title,
        originalTitle: nominee.title,
        poster: info.poster,
        year,
        awards: [{ category: "picture", year }],
      });
    }
  }

  bestPictures.sort((a, b) => a.name.localeCompare(b.name, "es"));

  const pictureNominations = {};

  for (const [year, group] of pictureGroups) {
    pictureNominations[`pictures|picture|${year}`] = {
      edition: editionByYear.get(year),
      nominees: sortedWinnersFirst(group.nominees).map((nominee) => {
        const info = filmInfo(nominee.title, year);
        return {
          title: info.title,
          originalTitle: nominee.title,
          poster: info.poster,
          winner: nominee.winner,
        };
      }),
    };
  }

  const report = buildValidationReport({
    canonicalYears,
    directorGroups,
    pictureGroups,
    directorEntries: directors,
    pictureEntries: bestPictures,
    filmResults,
    personResults,
  });

  assertCritical(report);

  await Promise.all([
    writeModule("directors.js", "directors", directors),
    writeModule("directorNominations.js", "directorNominations", directorNominations),
    writeModule("bestPictures.js", "bestPictures", bestPictures),
    writeModule("pictureNominations.js", "pictureNominations", pictureNominations),
  ]);

  await fs.writeFile(reportPath, formatValidationReport(report));

  console.log(
    `Datos generados: ${directors.length} directores, ${bestPictures.length} películas.`
  );
  console.log(
    `Imágenes sin resolver: ${report.missingPhotos.length} retratos, ${report.missingPosters.length} carteles.`
  );
  console.log(`Informe: ${path.relative(projectRoot, reportPath)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
