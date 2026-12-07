import fs from "node:fs/promises";
import path from "node:path";

const API_BASE = "https://api.themoviedb.org/3";
const CACHE_VERSION = 1;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function readCredentials(envPath) {
  const content = await fs.readFile(envPath, "utf8");

  const read = (key) => {
    const match = content.match(new RegExp(`${key}\\s*=\\s*(.*)`));
    if (!match) return null;
    return match[1].trim().replace(/^['"]|['"];?$/g, "");
  };

  return { apiKey: read("API"), token: read("TOKEN") };
}

export function normalizeTitle(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export async function mapLimit(items, limit, mapper) {
  const results = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await mapper(items[index], index);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function yearWindow(yearKey) {
  const [first, second] = yearKey.split("/");
  const start = Number(first);
  const end = second
    ? second.length === 2
      ? Number(`${String(start).slice(0, 2)}${second}`)
      : Number(second)
    : start;

  return { start: start - 1, end: end + 1 };
}

function resultYear(result) {
  const year = Number((result.release_date ?? "").slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
}

function yearDistance(year, window) {
  if (!year) return 99;
  if (year < window.start) return window.start - year;
  if (year > window.end) return year - window.end;
  return 0;
}

function chooseMovie(results, title, yearKey, expectedPoster = null) {
  const wanted = normalizeTitle(title);
  const window = yearWindow(yearKey);
  const candidates = results.filter((result) => result.poster_path);

  if (!candidates.length) return null;

  if (expectedPoster) {
    const posterMatch = candidates.find((result) => result.poster_path === expectedPoster);
    if (posterMatch) return { result: posterMatch, distance: 0, exact: true };
  }

  const exact = candidates.filter((result) => normalizeTitle(result.original_title) === wanted);
  const pool = exact.length ? exact : candidates;

  return pool
    .map((result) => ({
      result,
      distance: yearDistance(resultYear(result), window),
      exact: exact.includes(result),
    }))
    .sort(
      (a, b) =>
        a.distance - b.distance || (b.result.popularity ?? 0) - (a.result.popularity ?? 0)
    )[0];
}

function choosePerson(results, name) {
  const wanted = normalizeTitle(name);
  const candidates = results.filter((result) => result.profile_path);

  if (!candidates.length) return null;

  const exact = candidates.filter((result) => normalizeTitle(result.name) === wanted);
  const pool = exact.length ? exact : candidates;

  return pool.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))[0];
}

async function loadCache(cachePath) {
  try {
    const content = await fs.readFile(cachePath, "utf8");
    const parsed = JSON.parse(content);

    if (parsed.version !== CACHE_VERSION) {
      return { version: CACHE_VERSION, persons: {}, movies: {} };
    }

    return parsed;
  } catch {
    return { version: CACHE_VERSION, persons: {}, movies: {} };
  }
}

export async function createTmdbClient({ apiKey, token, cachePath, concurrency = 6 }) {
  if (!apiKey && !token) {
    throw new Error("Faltan las credenciales de TMDB en .env");
  }

  const cache = await loadCache(cachePath);
  let dirty = 0;

  async function request(endpoint, params = {}, attempt = 0) {
    const url = new URL(`${API_BASE}${endpoint}`);

    if (apiKey) url.searchParams.set("api_key", apiKey);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }

    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        ...(token && !apiKey ? { authorization: `Bearer ${token}` } : {}),
      },
    });

    if (response.status === 429 && attempt < 3) {
      await sleep(1200 * (attempt + 1));
      return request(endpoint, params, attempt + 1);
    }

    if (!response.ok) {
      throw new Error(`TMDB respondió ${response.status} en ${endpoint}`);
    }

    return response.json();
  }

  async function persist(force = false) {
    if (!force && dirty < 25) return;
    dirty = 0;
    await fs.mkdir(path.dirname(cachePath), { recursive: true });
    await fs.writeFile(cachePath, `${JSON.stringify(cache, null, 2)}\n`);
  }

  async function resolveMovie(title, yearKey, { expectedPoster = null } = {}) {
    const key = `${title}|${yearKey}`;
    const cached = cache.movies[key];

    if (cached && Object.hasOwn(cached, "overview")) {
      if (!expectedPoster || cached.poster === expectedPoster) return cached;
    }

    const firstYear = Number(yearKey.split("/")[0]);
    const [withYear, withoutYear] = await Promise.all([
      request("/search/movie", { query: title, year: firstYear, language: "es-ES" }),
      request("/search/movie", { query: title, language: "es-ES" }),
    ]);

    const seen = new Set();
    const results = [];
    for (const result of [...(withYear.results ?? []), ...(withoutYear.results ?? [])]) {
      if (seen.has(result.id)) continue;
      seen.add(result.id);
      results.push(result);
    }

    const best = chooseMovie(results, title, yearKey, expectedPoster);
    let overview = best?.result.overview?.trim() ?? "";

    if (best && !overview) {
      try {
        const details = await request(`/movie/${best.result.id}`, { language: "en-US" });
        overview = details.overview?.trim() ?? "";
      } catch {
        overview = "";
      }
    }

    const value = best
      ? {
          title: best.result.title || best.result.original_title || title,
          originalTitle: title,
          poster: best.result.poster_path ?? null,
          releaseYear: resultYear(best.result),
          overview,
          match: best.exact && best.distance === 0 ? "exact" : best.exact ? "year" : "guess",
        }
      : {
          title,
          originalTitle: title,
          poster: null,
          releaseYear: null,
          overview: "",
          match: "missing",
        };

    cache.movies[key] = value;
    dirty += 1;
    await persist();
    return value;
  }

  async function resolvePerson(name) {
    const cached = cache.persons[name];
    if (cached) return cached;

    const response = await request("/search/person", { query: name, language: "es-ES" });
    const best = choosePerson(response.results ?? [], name);
    const value = {
      name,
      photo: best?.profile_path ?? null,
      match: best ? (normalizeTitle(best.name) === normalizeTitle(name) ? "exact" : "guess") : "missing",
    };

    cache.persons[name] = value;
    dirty += 1;
    await persist();
    return value;
  }

  return {
    resolveMovie,
    resolvePerson,
    concurrency,
    save: () => persist(true),
  };
}
