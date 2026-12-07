// Estatuillas ganadas por cada película, indexadas por póster.
import { filmWins } from "../data/filmWins.js";

export function filmOscarLabels(entry) {
  if (!entry?.poster) return [];
  return filmWins[entry.poster] ?? [];
}

export function filmOscarCount(entry) {
  return filmOscarLabels(entry).length;
}

export function filmOscarLabelsByPoster(poster) {
  if (!poster) return [];
  return filmWins[poster] ?? [];
}
