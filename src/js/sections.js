// Carga diferida de las secciones (datos y nominados) con caché.
import { pageConfigs } from "./pages.js";

export const SECTION_KEYS = ["actresses", "actors", "directors", "films", "soundtracks"];

const dataLoaders = {
  actresses: async () => (await import("../data/actresses.js")).actresses,
  actors: async () => (await import("../data/actors.js")).actors,
  directors: async () => (await import("../data/directors.js")).directors,
  films: async () => (await import("../data/bestPictures.js")).bestPictures,
  soundtracks: async () => (await import("../data/soundtracks.js")).soundtracks,
};

const nominationLoaders = {
  actresses: async () => (await import("../data/nominations.js")).nominations,
  actors: async () => (await import("../data/nominations.js")).nominations,
  directors: async () => (await import("../data/directorNominations.js")).directorNominations,
  films: async () => (await import("../data/pictureNominations.js")).pictureNominations,
  soundtracks: async () =>
    (await import("../data/soundtrackNominations.js")).soundtrackNominations,
};

const dataPromises = new Map();
const resolvedData = new Map();
const sectionPromises = new Map();

export function loadSectionData(key) {
  if (!dataPromises.has(key)) {
    const pending = dataLoaders[key]()
      .catch(() => [])
      .then((data) => {
        resolvedData.set(key, data);
        return data;
      });

    dataPromises.set(key, pending);
  }

  return dataPromises.get(key);
}

export function getSectionData(key) {
  return resolvedData.get(key) ?? [];
}

export function hasAllSectionData() {
  return SECTION_KEYS.every((key) => resolvedData.has(key));
}

export function loadSection(key) {
  if (!sectionPromises.has(key)) {
    const pending = Promise.all([loadSectionData(key), nominationLoaders[key]()]).then(
      ([data, nominations]) => ({ ...pageConfigs[key], data, nominations })
    );

    sectionPromises.set(key, pending);
  }

  return sectionPromises.get(key);
}

export function preloadSectionData() {
  return Promise.all(SECTION_KEYS.map((key) => loadSectionData(key)));
}
