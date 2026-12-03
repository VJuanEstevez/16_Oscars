export const ORDERS = ["alphabetical", "awards", "recent"];
export const CATEGORIES = ["all", "lead", "supporting"];
export const MIN_COLUMNS = 3;
export const MAX_COLUMNS = 6;
export const DEFAULT_COLUMNS = 4;

export const state = {
  query: "",
  order: "alphabetical",
  columns: DEFAULT_COLUMNS,
  category: "all",
  decade: "all"
};

function pick(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

export function loadState() {
  const params = new URLSearchParams(window.location.search);
  const columns = Number(params.get("cols"));

  state.query = (params.get("q") ?? "").trim();
  state.order = pick(params.get("order"), ORDERS, "alphabetical");
  state.category = pick(params.get("category"), CATEGORIES, "all");
  state.columns =
    Number.isInteger(columns) && columns >= MIN_COLUMNS && columns <= MAX_COLUMNS
      ? columns
      : DEFAULT_COLUMNS;

  const decade = params.get("decade");
  state.decade = decade && /^\d{4}$/.test(decade) ? decade : "all";

  return state;
}

export function syncUrl() {
  const params = new URLSearchParams();

  if (state.query) params.set("q", state.query);
  if (state.order !== "alphabetical") params.set("order", state.order);
  if (state.columns !== DEFAULT_COLUMNS) params.set("cols", String(state.columns));
  if (state.category !== "all") params.set("category", state.category);
  if (state.decade !== "all") params.set("decade", state.decade);

  const search = params.toString();
  const { pathname, hash } = window.location;

  window.history.replaceState(null, "", search ? `${pathname}?${search}${hash}` : `${pathname}${hash}`);
}
