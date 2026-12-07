const countWonAwards = (entries) =>
  entries.reduce((total, entry) => total + entry.awards.length, 0);

const countCeremonyAwards = (_entries, nominations) => Object.keys(nominations).length;

const loaders = {
  actresses: async () => {
    const [{ actresses }, { nominations }] = await Promise.all([
      import("../data/actresses.js"),
      import("../data/nominations.js"),
    ]);
    return { data: actresses, nominations };
  },
  actors: async () => {
    const [{ actors }, { nominations }] = await Promise.all([
      import("../data/actors.js"),
      import("../data/nominations.js"),
    ]);
    return { data: actors, nominations };
  },
  directors: async () => {
    const [{ directors }, { directorNominations }] = await Promise.all([
      import("../data/directors.js"),
      import("../data/directorNominations.js"),
    ]);
    return { data: directors, nominations: directorNominations };
  },
  films: async () => {
    const [{ bestPictures }, { pictureNominations }] = await Promise.all([
      import("../data/bestPictures.js"),
      import("../data/pictureNominations.js"),
    ]);
    return { data: bestPictures, nominations: pictureNominations };
  },
};

export const pageConfigs = {
  actresses: {
    key: "actresses",
    kind: "person",
    summaryType: "acting",
    showOscarCount: true,
    awardsCount: countWonAwards,
    load: loaders.actresses,
    nouns: ["actriz", "actrices"],
    sectionTitle: "Actrices",
    searchPlaceholder: "Buscar por nombre de actriz o de película",
    imageField: "photo",
    imageSize: "w342",
    modalImageSize: "w342",
    orders: ["alphabetical", "awards", "recent", "oldest"],
    orderLabels: {
      alphabetical: "Alfabético",
      awards: "Más premios",
      recent: "Más reciente",
      oldest: "Año (antiguo → reciente)",
    },
    categories: ["all", "lead", "supporting"],
    categoryLabels: {
      all: "Todas",
      lead: "Principal",
      supporting: "Reparto",
    },
    categoryTitles: {
      lead: "Mejor actriz protagonista",
      supporting: "Mejor actriz de reparto",
    },
    nominationKey: (award) => `actresses|${award.category}|${award.year}`,
    nomineeKind: "person",
    winnerLabel: "Ganadora",
    nomineeLabel: "Nominada",
    emptyFilters: "Ninguna actriz coincide con los filtros seleccionados.",
  },
  actors: {
    key: "actors",
    kind: "person",
    summaryType: "acting",
    showOscarCount: true,
    awardsCount: countWonAwards,
    load: loaders.actors,
    nouns: ["actor", "actores"],
    sectionTitle: "Actores",
    searchPlaceholder: "Buscar por nombre de actor o de película",
    imageField: "photo",
    imageSize: "w342",
    modalImageSize: "w342",
    orders: ["alphabetical", "awards", "recent", "oldest"],
    orderLabels: {
      alphabetical: "Alfabético",
      awards: "Más premios",
      recent: "Más reciente",
      oldest: "Año (antiguo → reciente)",
    },
    categories: ["all", "lead", "supporting"],
    categoryLabels: {
      all: "Todas",
      lead: "Principal",
      supporting: "Reparto",
    },
    categoryTitles: {
      lead: "Mejor actor protagonista",
      supporting: "Mejor actor de reparto",
    },
    nominationKey: (award) => `actors|${award.category}|${award.year}`,
    nomineeKind: "person",
    winnerLabel: "Ganador",
    nomineeLabel: "Nominado",
    emptyFilters: "Ningún actor coincide con los filtros seleccionados.",
  },
  directors: {
    key: "directors",
    kind: "person",
    summaryType: "directions",
    showOscarCount: true,
    awardsCount: countCeremonyAwards,
    load: loaders.directors,
    nouns: ["director", "directores"],
    sectionTitle: "Directores",
    searchPlaceholder: "Buscar por nombre de director o de película",
    imageField: "photo",
    imageSize: "w342",
    modalImageSize: "w342",
    orders: ["alphabetical", "awards", "recent", "oldest"],
    orderLabels: {
      alphabetical: "Alfabético",
      awards: "Más premios",
      recent: "Más reciente",
      oldest: "Año (antiguo → reciente)",
    },
    categories: [],
    categoryLabels: {},
    categoryTitles: {
      director: "Mejor dirección",
    },
    nominationKey: (award) => `directors|director|${award.year}`,
    nomineeKind: "person",
    winnerLabel: "Ganador",
    nomineeLabel: "Nominado",
    emptyFilters: "Ningún director coincide con los filtros seleccionados.",
  },
  films: {
    key: "films",
    kind: "film",
    summaryType: "picture",
    awardsCount: countCeremonyAwards,
    load: loaders.films,
    nouns: ["película", "películas"],
    sectionTitle: "Películas",
    searchPlaceholder: "Buscar por título de película",
    imageField: "poster",
    imageSize: "w342",
    modalImageSize: "w342",
    orders: ["alphabetical", "recent", "oldest"],
    orderLabels: {
      alphabetical: "Alfabético",
      recent: "Más reciente",
      oldest: "Año (antiguo → reciente)",
    },
    categories: [],
    categoryLabels: {},
    categoryTitles: {
      picture: "Mejor película",
    },
    nominationKey: (award) => `pictures|picture|${award.year}`,
    nomineeKind: "film",
    winnerLabel: "Ganadora",
    emptyFilters: "Ninguna película coincide con los filtros seleccionados.",
  },
};
