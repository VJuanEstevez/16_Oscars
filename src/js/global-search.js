// Búsqueda global: agrupa las coincidencias de las cuatro secciones.
import { filterPeople, sortPeople } from "./filters.js";
import { pageConfigs } from "./pages.js";
import { SECTION_KEYS, getSectionData, hasAllSectionData } from "./sections.js";
import { state } from "./state.js";

export const GROUP_LIMIT = 12;

/**
 * Devuelve los grupos coincidentes con la consulta, o `null` si aún no hay
 * datos cargados. El grupo de la sección actual respeta los filtros y el
 * orden elegidos; el resto solo aplica la consulta, orden alfabético y un
 * límite de tarjetas.
 */
export function searchSectionsSync(query, currentKey) {
  const needle = (query ?? "").trim();
  if (!needle) return [];
  if (!hasAllSectionData()) return null;

  const queryOnly = { query: needle, category: "all", decade: "all" };

  return SECTION_KEYS.map((key) => {
    const config = pageConfigs[key];
    const data = getSectionData(key);
    const isCurrent = key === currentKey;
    const criteria = isCurrent ? state : queryOnly;
    const matched = filterPeople(data, criteria, config);
    const ordered = sortPeople(
      matched,
      isCurrent ? state.order : "alphabetical",
      config
    );
    const shown = isCurrent ? ordered : ordered.slice(0, GROUP_LIMIT);

    return {
      key,
      config,
      isCurrent,
      entries: shown,
      total: matched.length,
      limited: shown.length < matched.length,
    };
  }).filter((group) => group.total > 0);
}
