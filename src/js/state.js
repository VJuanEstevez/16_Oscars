export const ORDERS = ["alphabetical", "awards", "recent", "oldest"];
export const CATEGORIES = ["all", "lead", "supporting"];
export const MIN_COLUMNS = 3;
export const MAX_COLUMNS = 6;
export const DEFAULT_COLUMNS = 4;

export const state = {
  query: "",
  order: "alphabetical",
  columns: DEFAULT_COLUMNS,
  category: "all",
  decade: "all",
};

function pick(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

export function loadState({ orders = ORDERS, categories = CATEGORIES, hasCategory = true } = {}) {
  const params = new URLSearchParams(window.location.search);
  const columns = Number(params.get("cols"));
  const availableOrders = orders.length ? orders : ORDERS;

  state.query = (params.get("q") ?? "").trim();
  state.order = pick(params.get("order"), availableOrders, availableOrders[0]);
  state.category = hasCategory ? pick(params.get("category"), categories, "all") : "all";
  state.columns =
    Number.isInteger(columns) && columns >= MIN_COLUMNS && columns <= MAX_COLUMNS
      ? columns
      : DEFAULT_COLUMNS;

  const decade = params.get("decade");
  state.decade = decade && /^\d{4}$/.test(decade) ? decade : "all";

  return state;
}

export function syncUrl({ hasCategory = true, defaultOrder = "alphabetical" } = {}) {
  const params = new URLSearchParams();

  if (state.query) params.set("q", state.query);
  if (state.order !== defaultOrder) params.set("order", state.order);
  if (state.columns !== DEFAULT_COLUMNS) params.set("cols", String(state.columns));
  if (hasCategory && state.category !== "all") params.set("category", state.category);
  if (state.decade !== "all") params.set("decade", state.decade);

  const search = params.toString();
  const { pathname, hash } = window.location;

  window.history.replaceState(
    null,
    "",
    search ? `${pathname}?${search}${hash}` : `${pathname}${hash}`
  );
}
