import { filmOscarLabels } from "./film-oscars.js";
import { createOscarCount, setImageSource } from "./ui.js";
import { loadSynopses } from "./synopses.js";
import { runViewTransition } from "./view-transitions.js";

const FILM_TRANSITION_NAME = "film-poster";

export function createFilmDetail({ dialog, personView, personBody, getConfig }) {
  const element = document.createElement("div");
  element.className = "modal-film-view";
  element.hidden = true;

  const backButton = document.createElement("button");
  backButton.type = "button";
  backButton.className = "modal-film-back";

  const backIcon = document.createElement("span");
  backIcon.setAttribute("aria-hidden", "true");
  backIcon.textContent = "←";
  backButton.append(backIcon, document.createTextNode(" Volver"));

  const body = document.createElement("div");
  body.className = "modal-film-body";

  const hero = document.createElement("div");
  hero.className = "modal-film-hero";

  const poster = document.createElement("img");
  poster.className = "modal-film-poster";
  poster.alt = "";
  poster.width = 342;
  poster.height = 513;
  poster.decoding = "async";

  const copy = document.createElement("div");
  copy.className = "modal-film-copy";

  const title = document.createElement("h2");
  title.className = "modal-film-title";
  title.id = "modal-film-title";
  title.tabIndex = -1;

  const original = document.createElement("p");
  original.className = "modal-film-original";
  original.hidden = true;

  const meta = document.createElement("p");
  meta.className = "modal-film-meta";

  const context = document.createElement("p");
  context.className = "modal-film-context";

  const oscars = document.createElement("p");
  oscars.className = "modal-film-oscars";
  oscars.hidden = true;

  copy.append(title, original, meta, context, oscars);
  hero.append(poster, copy);

  const synopsis = document.createElement("p");
  synopsis.className = "modal-film-synopsis";

  const empty = document.createElement("p");
  empty.className = "modal-film-empty";
  empty.hidden = true;
  empty.textContent = "Sinopsis no disponible.";

  body.append(hero, synopsis, empty);
  element.append(backButton, body);

  let active = false;
  let transitioning = false;
  let sourcePoster = null;
  let focusTarget = null;
  let savedScrollTop = 0;
  let requestId = 0;

  function setContent({ film, award, nominee }) {
    const config = getConfig();
    const category = config.categoryTitles[award.category] ?? award.category;
    const role = nominee.winner ? config.winnerLabel : config.nomineeLabel;

    title.textContent = film.title;
    meta.textContent = award.year;
    context.textContent = [category, nominee.name, role].filter(Boolean).join(" · ");
    original.textContent =
      film.originalTitle && film.originalTitle !== film.title ? film.originalTitle : "";
    original.hidden = !original.textContent;

    const labels = filmOscarLabels(film);
    oscars.hidden = labels.length === 0;
    if (labels.length > 0) {
      oscars.replaceChildren(createOscarCount(labels.length, "modal-oscars", labels));
    }

    setImageSource(poster, film.poster, "w342");

    synopsis.hidden = false;
    synopsis.textContent = "Cargando sinopsis…";
    empty.hidden = true;

    const current = ++requestId;

    loadSynopses().then((synopses) => {
      if (current !== requestId || !active) return;

      const text = film.overview || synopses[film.poster] || "";
      synopsis.textContent = text;
      synopsis.hidden = !text;
      empty.hidden = Boolean(text);
    });
  }

  function show({ film, award, nominee, sourcePoster: posterElement, focusTarget: target }) {
    if (active || transitioning) return;

    transitioning = true;
    active = true;
    sourcePoster = posterElement ?? null;
    focusTarget = target ?? null;
    savedScrollTop = personBody.scrollTop;

    setContent({ film, award, nominee });

    if (sourcePoster && film.poster) {
      poster.src = sourcePoster.src;
      poster.classList.remove("is-broken");
    }

    if (sourcePoster) sourcePoster.style.viewTransitionName = FILM_TRANSITION_NAME;
    dialog.classList.add("is-film-transition");

    runViewTransition(() => {
      if (sourcePoster) sourcePoster.style.removeProperty("view-transition-name");

      personView.hidden = true;
      element.hidden = false;
      dialog.setAttribute("aria-labelledby", title.id);
      if (sourcePoster) poster.style.viewTransitionName = FILM_TRANSITION_NAME;
      body.scrollTop = 0;
      title.focus({ preventScroll: true });
    }).then(() => {
      if (sourcePoster) poster.style.removeProperty("view-transition-name");
      if (film.poster) setImageSource(poster, film.poster, "w342");
      dialog.classList.remove("is-film-transition");
      transitioning = false;
    });
  }

  function back() {
    if (!active || transitioning) return;

    transitioning = true;

    if (sourcePoster) poster.style.viewTransitionName = FILM_TRANSITION_NAME;
    dialog.classList.add("is-film-transition");

    runViewTransition(() => {
      if (sourcePoster) poster.style.removeProperty("view-transition-name");

      element.hidden = true;
      personView.hidden = false;
      dialog.setAttribute("aria-labelledby", "modal-title");
      personBody.scrollTop = savedScrollTop;

      if (sourcePoster) sourcePoster.style.viewTransitionName = FILM_TRANSITION_NAME;
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    }).then(() => {
      if (sourcePoster) sourcePoster.style.removeProperty("view-transition-name");
      dialog.classList.remove("is-film-transition");
      active = false;
      transitioning = false;
      requestId += 1;
    });
  }

  function reset() {
    active = false;
    transitioning = false;
    dialog.classList.remove("is-film-transition");
    requestId += 1;
    element.hidden = true;
    personView.hidden = false;
    dialog.setAttribute("aria-labelledby", "modal-title");
    poster.style.removeProperty("view-transition-name");
    if (sourcePoster) sourcePoster.style.removeProperty("view-transition-name");
    sourcePoster = null;
    focusTarget = null;
    savedScrollTop = 0;
    personBody.scrollTop = 0;
    synopsis.textContent = "";
    synopsis.hidden = false;
    empty.hidden = true;
    original.hidden = true;
    original.textContent = "";
    oscars.hidden = true;
    oscars.replaceChildren();
  }

  backButton.addEventListener("click", back);

  return {
    element,
    show,
    back,
    reset,
    isActive: () => active,
  };
}
