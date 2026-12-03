import { films } from "../data/films.js";
import { nominations } from "../data/nominations.js";
import { photos } from "../data/photos.js";
import { awardSummary, createSpan, imageUrl, posterUrl, setImageSource } from "./ui.js";

const CATEGORY_TITLES = {
  actresses: {
    lead: "Mejor actriz protagonista",
    supporting: "Mejor actriz de reparto"
  },
  actors: {
    lead: "Mejor actor protagonista",
    supporting: "Mejor actor de reparto"
  }
};

function editionLabel(edition) {
  return edition ? `${edition}.ª edición` : "Edición sin datos";
}

function filmInfo(title, year) {
  return films[`${title}|${year}`] ?? { title, poster: null };
}

function createPosters(entries) {
  const strip = document.createElement("div");
  strip.className = "nominee-posters";

  entries.forEach(({ poster }) => {
    const image = document.createElement("img");
    image.className = "nominee-poster";
    image.alt = "";
    image.width = 38;
    image.height = 57;
    image.loading = "lazy";
    image.decoding = "async";

    if (poster) image.src = posterUrl(poster);
    else image.classList.add("is-broken");

    strip.appendChild(image);
  });

  return strip;
}

function createAvatar(name) {
  const image = document.createElement("img");
  image.className = "nominee-avatar";
  image.alt = "";
  image.width = 26;
  image.height = 26;
  image.loading = "lazy";
  image.decoding = "async";

  const photo = photos[name];
  if (photo) image.src = imageUrl(photo, "w45");
  else image.classList.add("is-broken");

  return image;
}

function createNominee(nominee, isPerson, winnerLabel, year) {
  const item = document.createElement("li");
  item.className = "nominee";

  const winner = nominee.winner || isPerson;
  if (winner) item.classList.add("is-winner");

  const entries = nominee.films.map((film) => filmInfo(film, year));

  const person = document.createElement("div");
  person.className = "nominee-person";
  person.append(createAvatar(nominee.name), createSpan(nominee.name, "nominee-name"));

  item.appendChild(createPosters(entries));
  item.appendChild(person);
  item.appendChild(createSpan(entries.map((entry) => entry.title).join(" · "), "nominee-film"));
  if (winner) item.appendChild(createSpan(winnerLabel, "nominee-tag"));

  return item;
}

function createAwardBlock(award, personName, gender) {
  const group = nominations[`${gender}|${award.category}|${award.year}`];
  const block = document.createElement("section");
  block.className = "modal-award";

  const title = document.createElement("h3");
  title.className = "modal-award-title";
  title.textContent = CATEGORY_TITLES[gender][award.category];
  title.appendChild(createSpan(award.year, "modal-year"));
  block.appendChild(title);

  const edition = document.createElement("p");
  edition.className = "modal-edition";
  edition.textContent = `${editionLabel(group?.edition)} · Ganó por `;

  const winnerEntry = group?.nominees.find((nominee) => nominee.name === personName);
  const winningFilms = winnerEntry
    ? winnerEntry.films.map((film) => filmInfo(film, award.year).title)
    : award.films.map((item) => item.title);

  const film = document.createElement("em");
  film.textContent = winningFilms.join(" · ");
  edition.appendChild(film);
  block.appendChild(edition);

  if (!group) {
    const empty = document.createElement("p");
    empty.className = "modal-empty";
    empty.textContent = "No hay datos de nominados para esta edición.";
    block.appendChild(empty);
    return block;
  }

  const subtitle = document.createElement("h4");
  subtitle.className = "modal-subtitle";
  subtitle.textContent = `Nominados de la gala (${group.nominees.length})`;
  block.appendChild(subtitle);

  const list = document.createElement("ul");
  list.className = "nominee-list";
  const winnerLabel = gender === "actresses" ? "Ganadora" : "Ganador";

  group.nominees.forEach((nominee) => {
    list.appendChild(createNominee(nominee, nominee.name === personName, winnerLabel, award.year));
  });

  block.appendChild(list);
  return block;
}

export function initModal({ dialog, gender }) {
  const avatar = dialog.querySelector(".modal-avatar");
  const title = dialog.querySelector(".modal-title");
  const meta = dialog.querySelector(".modal-meta");
  const body = dialog.querySelector(".modal-body");
  const closeButton = dialog.querySelector(".modal-close");

  let lastFocused = null;

  avatar.addEventListener("error", () => avatar.classList.add("is-broken"));

  function open(person) {
    lastFocused = document.activeElement;

    setImageSource(avatar, person.photo);
    title.textContent = person.name;
    meta.textContent = awardSummary(person);

    const awards = person.awards
      .slice()
      .sort((a, b) => parseInt(b.year, 10) - parseInt(a.year, 10));

    body.replaceChildren(...awards.map((award) => createAwardBlock(award, person.name, gender)));

    dialog.showModal();
    document.documentElement.classList.add("is-modal-open");
    closeButton.focus();
  }

  function close() {
    dialog.close();
  }

  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("is-modal-open");
    if (lastFocused instanceof HTMLElement) lastFocused.focus();
  });

  closeButton.addEventListener("click", close);

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });

  return { open, close };
}
