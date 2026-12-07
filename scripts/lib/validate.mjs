function winnersOf(group) {
  return group.nominees.filter((nominee) => nominee.winner);
}

export function buildValidationReport({
  canonicalYears,
  directorGroups,
  pictureGroups,
  directorEntries,
  pictureEntries,
  filmResults,
  personResults,
}) {
  const missingPhotos = [];
  const guessedPhotos = [];
  const missingPosters = [];
  const guessedPosters = [];
  const yearsWithoutDirectorWinner = [];
  const yearsWithoutPictureWinner = [];
  const yearsWithSeveralPictureWinners = [];

  for (const [year, group] of directorGroups) {
    if (winnersOf(group).length === 0) yearsWithoutDirectorWinner.push(year);
  }

  for (const [year, group] of pictureGroups) {
    const winners = winnersOf(group);
    if (winners.length === 0) yearsWithoutPictureWinner.push(year);
    if (winners.length > 1) yearsWithSeveralPictureWinners.push(year);
  }

  for (const [name, result] of personResults) {
    if (!result.photo) missingPhotos.push(name);
    else if (result.match !== "exact" && result.match !== "catalog") {
      guessedPhotos.push({ name, match: result.match });
    }
  }

  for (const [key, result] of filmResults) {
    if (!result.poster) missingPosters.push(key);
    else if (!["exact", "year", "catalog"].includes(result.match)) {
      guessedPosters.push({ key, match: result.match, matchedTitle: result.title });
    }
  }

  const report = {
    canonicalYears: canonicalYears.size,
    directorYears: directorGroups.size,
    pictureYears: pictureGroups.size,
    directorNominees: [...directorGroups.values()].reduce(
      (total, group) => total + group.nominees.length,
      0
    ),
    pictureNominees: [...pictureGroups.values()].reduce(
      (total, group) => total + group.nominees.length,
      0
    ),
    directors: directorEntries.length,
    pictures: pictureEntries.length,
    missingPhotos,
    guessedPhotos,
    missingPosters,
    guessedPosters,
    yearsWithoutDirectorWinner,
    yearsWithoutPictureWinner,
    yearsWithSeveralPictureWinners,
  };

  return report;
}

export function assertCritical(report) {
  const errors = [];

  if (report.directorYears !== report.canonicalYears) {
    errors.push(
      `Mejor dirección cubre ${report.directorYears} de ${report.canonicalYears} ceremonias.`
    );
  }

  if (report.pictureYears !== report.canonicalYears) {
    errors.push(
      `Mejor película cubre ${report.pictureYears} de ${report.canonicalYears} ceremonias.`
    );
  }

  if (report.yearsWithoutDirectorWinner.length) {
    errors.push(
      `Ceremonias sin ganador de dirección: ${report.yearsWithoutDirectorWinner.join(", ")}.`
    );
  }

  if (report.yearsWithoutPictureWinner.length) {
    errors.push(
      `Ceremonias sin ganadora de película: ${report.yearsWithoutPictureWinner.join(", ")}.`
    );
  }

  if (report.yearsWithSeveralPictureWinners.length) {
    errors.push(
      `Ceremonias con varias ganadoras de película: ${report.yearsWithSeveralPictureWinners.join(", ")}.`
    );
  }

  if (errors.length) {
    throw new Error(`Validación fallida:\n- ${errors.join("\n- ")}`);
  }
}

function listOrNone(items) {
  return items.length ? items.map((item) => `- ${item}`).join("\n") : "- Ninguno";
}

export function formatValidationReport(report) {
  const guessedPhotoLines = report.guessedPhotos.map(
    (entry) => `${entry.name} (${entry.match})`
  );
  const guessedPosterLines = report.guessedPosters.map(
    (entry) => `${entry.key} → ${entry.matchedTitle} (${entry.match})`
  );

  return `# Informe de datos

Generado por \`scripts/build-awards-data.mjs\`.

## Cobertura

- Ceremonias canónicas: ${report.canonicalYears}
- Mejor dirección: ${report.directorYears} ceremonias, ${report.directorNominees} nominaciones, ${report.directors} directores ganadores.
- Mejor película: ${report.pictureYears} ceremonias, ${report.pictureNominees} nominaciones, ${report.pictures} películas ganadoras.

## Imágenes

### Retratos de directores sin resolver

${listOrNone(report.missingPhotos)}

### Retratos de directores resueltos por aproximación

${listOrNone(guessedPhotoLines)}

### Carteles sin resolver

${listOrNone(report.missingPosters)}

### Carteles resueltos por aproximación

${listOrNone(guessedPosterLines)}

## Incidencias

- Ceremonias sin ganador de dirección: ${report.yearsWithoutDirectorWinner.length}
- Ceremonias sin ganadora de película: ${report.yearsWithoutPictureWinner.length}
- Ceremonias con varias ganadoras de película: ${report.yearsWithSeveralPictureWinners.length}
`;
}
