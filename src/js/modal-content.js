import { films } from "../data/films.js";
import { photos } from "../data/photos.js";
import { createSpan, imageUrl, posterUrl } from "./ui.js";

const originalTitleByPoster = new Map(
  Object.entries(films)
    .map(([key, film]) => {
      if (!film.poster) return null;
      return [film.poster, key.slice(0, key.lastIndexOf("|"))];
    })
    .filter(Boolean)
);

function editionLabel(edition) {
  return edition ? `${edition}.ª edición` : "Edición sin datos";
}

function filmInfo(entry, year) {
  if (typeof entry === "string") {
    const info = films[`${entry}|${year}`];

    return info
      ? { ...info, originalTitle: entry }
      : { title: entry, poster: null, originalTitle: entry };
  }

  return {
    ...entry,
    originalTitle: entry.originalTitle ?? originalTitleByPoster.get(entry.poster) ?? null,
  };
}

function createPosterImage(path, className, width, height) {
  const image = document.createElement("img");
  image.className = className;
  image.alt = "";
  image.width = width;
  image.height = height;
  image.loading = "lazy";
  image.decoding = "async";

  if (path) {
    image.src = posterUrl(path);
    image.dataset.poster = path;
  } else {
    image.classList.add("is-broken");
  }

  return image;
}

function createPosters(entries) {
  const strip = document.createElement("div");
  strip.className = "nominee-posters";

  entries.forEach(({ poster }) => {
    strip.appendChild(createPosterImage(poster, "nominee-poster", 38, 57));
  });

  return strip;
}

function createAvatar(name, photo = null) {
  const image = document.createElement("img");
  image.className = "nominee-avatar";
  image.alt = "";
  image.width = 26;
  image.height = 26;
  image.loading = "lazy";
  image.decoding = "async";

  const path = photo ?? photos[name];
  if (path) image.src = imageUrl(path, "w45");
  else image.classList.add("is-broken");

  return image;
}

function createFilmLinks(entries, onFilmSelect, context) {
  const posters = document.createElement("div");
  posters.className = "nominee-posters";

  const titles = document.createElement("span");
  titles.className = "nominee-film";

  entries.forEach((entry, index) => {
    if (index > 0) {
      const separator = createSpan(" · ", "film-separator");
      separator.setAttribute("aria-hidden", "true");
      titles.appendChild(separator);
    }

    const titleButton = document.createElement("button");
    titleButton.type = "button";
    titleButton.className = "film-title-button";
    titleButton.setAttribute("aria-label", `Ver ficha de ${entry.title}`);
    titleButton.textContent = entry.title;

    const image = createPosterImage(entry.poster, "nominee-poster", 38, 57);
    const posterButton = document.createElement("span");
    posterButton.className = "film-poster-button";
    posterButton.appendChild(image);

    const open = () =>
      onFilmSelect(entry, {
        ...context,
        sourcePoster: image,
        focusTarget: titleButton,
      });

    titleButton.addEventListener("click", open);
    posterButton.addEventListener("click", open);

    posters.appendChild(posterButton);
    titles.appendChild(titleButton);
  });

  return { posters, titles };
}

function createPersonNominee(nominee, isPerson, winnerLabel, year, award, onFilmSelect) {
  const item = document.createElement("li");
  item.className = "nominee";

  const winner = nominee.winner || isPerson;
  if (winner) item.classList.add("is-winner");

  const entries = nominee.films.map((film) => filmInfo(film, year));

  const person = document.createElement("div");
  person.className = "nominee-person";
  person.append(createAvatar(nominee.name, nominee.photo), createSpan(nominee.name, "nominee-name"));

  if (onFilmSelect) {
    const { posters, titles } = createFilmLinks(entries, onFilmSelect, {
      award,
      nominee: { ...nominee, winner },
    });

    item.appendChild(posters);
    item.appendChild(person);
    item.appendChild(titles);
  } else {
    item.appendChild(createPosters(entries));
    item.appendChild(person);
    item.appendChild(
      createSpan(
        entries.map((entry) => entry.title).join(" · "),
        "nominee-film"
      )
    );
  }

  if (winner) item.appendChild(createSpan(winnerLabel, "nominee-tag"));

  return item;
}

function createFilmNominee(nominee, winnerLabel) {
  const item = document.createElement("li");
  item.className = "nominee nominee--film";
  if (nominee.winner) item.classList.add("is-winner");

  const info = document.createElement("div");
  info.className = "nominee-film-info";
  info.appendChild(createSpan(nominee.title, "nominee-film-title"));

  if (nominee.originalTitle && nominee.originalTitle !== nominee.title) {
    info.appendChild(createSpan(nominee.originalTitle, "nominee-original-title"));
  }

  item.appendChild(createPosterImage(nominee.poster, "nominee-poster", 44, 66));
  item.appendChild(info);
  if (nominee.winner) item.appendChild(createSpan(winnerLabel, "nominee-tag"));

  return item;
}

export function createAwardBlock(award, entry, config, onFilmSelect) {
  const group = config.nominations[config.nominationKey(award)];
  const block = document.createElement("section");
  block.className = "modal-award";

  const title = document.createElement("h3");
  title.className = "modal-award-title";
  title.textContent = config.categoryTitles[award.category] ?? award.category;
  title.appendChild(createSpan(award.year, "modal-year"));
  block.appendChild(title);

  const edition = document.createElement("p");
  edition.className = "modal-edition";

  if (config.kind === "film") {
    const parts = [];
    if (group?.edition) parts.push(editionLabel(group.edition));
    parts.push("Ganadora de la gala");
    edition.textContent = parts.join(" · ");
  } else {
    edition.append(`${editionLabel(group?.edition)} · Ganó por `);

    const winnerEntry = group?.nominees.find((nominee) => nominee.name === entry.name);
    const winningFilms = winnerEntry
      ? (winnerEntry.winningFilms ?? winnerEntry.films).map((film) =>
          filmInfo(film, award.year)
        )
      : award.films.map((film) => filmInfo(film, award.year));

    const filmList = document.createElement("span");
    filmList.className = "modal-edition-films";

    winningFilms.forEach((film, index) => {
      if (index > 0) {
        const separator = createSpan(" · ", "film-separator");
        separator.setAttribute("aria-hidden", "true");
        filmList.appendChild(separator);
      }

      if (!onFilmSelect) {
        filmList.appendChild(document.createTextNode(film.title));
        return;
      }

      const button = document.createElement("button");
      button.type = "button";
      button.className = "film-title-button modal-edition-film";
      button.setAttribute("aria-label", `Ver ficha de ${film.title}`);
      button.textContent = film.title;
      button.addEventListener("click", () => {
        const sourcePoster = [...block.querySelectorAll(".nominee.is-winner .nominee-poster")].find(
          (image) => image.dataset.poster === film.poster
        );

        onFilmSelect(film, {
          award,
          nominee: { name: entry.name, winner: true },
          sourcePoster: sourcePoster ?? null,
          focusTarget: button,
        });
      });
      filmList.appendChild(button);
    });

    edition.appendChild(filmList);
  }

  block.appendChild(edition);

  if (!group) {
    if (config.hideMissingNominees) return block;
    const empty = document.createElement("p");
    empty.className = "modal-empty";
    empty.textContent = "No hay datos de nominados para esta edición.";
    block.appendChild(empty);
    return block;
  }

  const nominees = document.createElement("details");
  nominees.className = "modal-nominees";

  const subtitle = document.createElement("summary");
  subtitle.className = "modal-subtitle modal-nominees-summary";
  subtitle.textContent =
    config.nomineeKind === "film"
      ? `Nominadas de la gala (${group.nominees.length})`
      : `Nominados de la gala (${group.nominees.length})`;
  nominees.appendChild(subtitle);

  const list = document.createElement("ul");
  list.className = "nominee-list modal-nominees-list";

  if (config.nomineeKind === "film") {
    group.nominees.forEach((nominee) => {
      list.appendChild(createFilmNominee(nominee, config.winnerLabel));
    });
  } else {
    group.nominees.forEach((nominee) => {
      list.appendChild(
        createPersonNominee(
          nominee,
          nominee.name === entry.name,
          config.winnerLabel,
          award.year,
          award,
          onFilmSelect
        )
      );
    });
  }

  nominees.appendChild(list);
  block.appendChild(nominees);
  return block;
}
