import { countCategories } from "./filters.js";

const IMAGE_BASE = "https://image.tmdb.org/t/p";

export function imageUrl(path, size = "w185") {
  return `${IMAGE_BASE}/${size}${path}`;
}

export function posterUrl(path, size = "w92") {
  return imageUrl(path, size);
}

export function setImageSource(image, path, size = "w185") {
  if (!path) {
    image.classList.add("is-broken");
    image.removeAttribute("src");
    return;
  }

  image.classList.remove("is-broken");
  image.src = imageUrl(path, size);
}

export function createSpan(text, className) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}

export function createImage(path, className, size = "w185") {
  const image = document.createElement("img");
  image.className = className;
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  setImageSource(image, path, size);
  image.addEventListener(
    "error",
    () => {
      image.classList.add("is-broken");
      image.removeAttribute("src");
    },
    { once: true }
  );
  return image;
}

export function awardSummary(person) {
  const total = countCategories(person);
  const parts = [];

  if (total.lead) parts.push(`Principal ${total.lead}`);
  if (total.supporting) parts.push(`Reparto ${total.supporting}`);

  return parts.join(" · ");
}

export function createCard(person, onSelect) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  card.setAttribute("aria-haspopup", "dialog");
  card.appendChild(createImage(person.photo, "avatar", "w342"));
  card.appendChild(createSpan(person.name, "person-name"));
  card.appendChild(createSpan(awardSummary(person), "award-badge"));
  card.addEventListener("click", () => onSelect(person));
  return card;
}

export function renderList(container, people, onSelect) {
  const fragment = document.createDocumentFragment();

  people.forEach((person) => fragment.appendChild(createCard(person, onSelect)));
  container.replaceChildren(fragment);
}

export function renderEmpty(container, message) {
  const paragraph = document.createElement("p");
  paragraph.className = "empty-message";
  paragraph.textContent = message;
  container.replaceChildren(paragraph);
}
