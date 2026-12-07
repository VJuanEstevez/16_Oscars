import { createFilmDetail } from "./film-detail.js";
import { filmOscarLabels } from "./film-oscars.js";
import { createAwardBlock } from "./modal-content.js";
import { preloadSynopses } from "./synopses.js";
import { awardSummary, createOscarCount, setImageSource } from "./ui.js";
import { runViewTransition } from "./view-transitions.js";

const ENTRY_TRANSITION_NAME = "entry-image";

function personOscarLabels(entry, config) {
  return entry.awards
    .slice()
    .sort((a, b) => parseInt(b.year, 10) - parseInt(a.year, 10))
    .map((award) => {
      const category = config.categoryTitles[award.category] ?? award.category;
      return `${category} · ${award.year}`;
    });
}

export function initModal({ dialog }) {
  const image = dialog.querySelector(".modal-avatar");
  const title = dialog.querySelector(".modal-title");
  const meta = dialog.querySelector(".modal-meta");
  const body = dialog.querySelector(".modal-body");
  const closeButton = dialog.querySelector(".modal-close");
  const panel = dialog.querySelector(".modal-panel");
  const header = dialog.querySelector(".modal-header");

  let config = null;

  const personView = document.createElement("div");
  personView.className = "modal-person-view";
  panel.insertBefore(personView, header);
  personView.append(header, body);

  const filmDetail = createFilmDetail({
    dialog,
    personView,
    personBody: body,
    getConfig: () => config,
  });
  panel.appendChild(filmDetail.element);

  let lastFocused = null;
  let sourceImage = null;
  let oscarsRow = null;

  image.addEventListener("error", () => image.classList.add("is-broken"));

  function setOscars(entry) {
    if (config.showOscarCount === false) {
      if (oscarsRow) oscarsRow.hidden = true;
      return;
    }

    const labels = config.oscarLabels
      ? config.oscarLabels(entry)
      : config.kind === "film"
        ? filmOscarLabels(entry)
        : personOscarLabels(entry, config);

    if (labels.length === 0) {
      if (oscarsRow) oscarsRow.hidden = true;
      return;
    }

    const row = createOscarCount(labels.length, "modal-oscars", labels);

    if (oscarsRow) oscarsRow.replaceWith(row);
    else meta.after(row);

    oscarsRow = row;
  }

  function setEntryName(element, name) {
    if (!element) return;

    if (name) element.style.viewTransitionName = name;
    else element.style.removeProperty("view-transition-name");
  }

  function openFilm(film, context) {
    filmDetail.show({ ...context, film });
  }

  function open(entry, nextConfig, source = null) {
    config = nextConfig;
    const isFilm = config.kind === "film";

    lastFocused = document.activeElement;
    sourceImage = source;

    filmDetail.reset();
    dialog.classList.toggle("is-poster", isFilm);

    setImageSource(image, entry[config.imageField], config.modalImageSize);
    title.textContent = entry.name;
    meta.textContent = entry.composer
      ? `${awardSummary(entry, config)} · ${entry.composer}`
      : awardSummary(entry, config);
    setOscars(entry);

    const awards = entry.awards
      .slice()
      .sort((a, b) => parseInt(b.year, 10) - parseInt(a.year, 10));
    const shownAwards = isFilm ? awards.slice(0, 1) : awards;
    const content = shownAwards.map((award) =>
      createAwardBlock(award, entry, config, isFilm ? null : openFilm)
    );

    setEntryName(sourceImage, ENTRY_TRANSITION_NAME);

    runViewTransition(() => {
      setEntryName(sourceImage, null);
      setEntryName(image, ENTRY_TRANSITION_NAME);

      body.replaceChildren(...content);

      dialog.showModal();
      document.documentElement.classList.add("is-modal-open");
      closeButton.focus();
      if (!isFilm) preloadSynopses();
    }).then(() => setEntryName(image, null));
  }

  function close() {
    if (!dialog.open) return;

    if (filmDetail.isActive()) {
      runViewTransition(() => dialog.close());
      return;
    }

    setEntryName(image, ENTRY_TRANSITION_NAME);

    runViewTransition(() => {
      setEntryName(image, null);
      setEntryName(sourceImage, ENTRY_TRANSITION_NAME);

      dialog.close();
    }).then(() => setEntryName(sourceImage, null));
  }

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });

  dialog.addEventListener("close", () => {
    filmDetail.reset();
    document.documentElement.classList.remove("is-modal-open");
    if (lastFocused instanceof HTMLElement) lastFocused.focus();
    sourceImage = null;
  });

  closeButton.addEventListener("click", close);

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });

  return { open, close };
}
