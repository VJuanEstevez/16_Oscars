const IMAGE_BASE = "https://image.tmdb.org/t/p";
const OSCAR_IMAGE = `${import.meta.env.BASE_URL}Oscar.png`;

export function imageUrl(path, size = "w185") {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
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

export function awardSummary(entry, config) {
  if (config.summaryType === "picture") {
    const award = entry.awards[0];
    return `${config.categoryTitles[award.category]} · ${award.year}`;
  }

  if (config.summaryType === "directions") {
    const total = entry.awards.length;
    return total === 1 ? "1 premio" : `${total} premios`;
  }

  const counts = {
    lead: 0,
    supporting: 0,
  };

  entry.awards.forEach((award) => {
    if (award.category in counts) counts[award.category] += 1;
  });

  const parts = [];
  if (counts.lead) parts.push(`Principal ${counts.lead}`);
  if (counts.supporting) parts.push(`Reparto ${counts.supporting}`);

  return parts.join(" · ");
}

export function awardYears(entry) {
  const years = [...new Set(entry.awards.map((award) => award.year))].sort(
    (a, b) => parseInt(a, 10) - parseInt(b, 10)
  );

  return years.join(" · ");
}

export function createOscarCount(count, className = "oscar-count", labels = []) {
  const row = document.createElement("span");
  row.className = className;
  row.setAttribute("role", "img");

  const headline = count === 1 ? "1 premio Oscar" : `${count} premios Oscar`;
  row.setAttribute(
    "aria-label",
    labels.length > 0 ? `${headline}: ${labels.join(", ")}` : headline
  );

  for (let index = 0; index < count; index += 1) {
    const label = labels[index] ?? "";
    const oscar = document.createElement("img");
    oscar.className = "oscar-icon";
    oscar.src = OSCAR_IMAGE;
    oscar.alt = "";
    if (label) oscar.dataset.tooltip = label;
    oscar.width = 19;
    oscar.height = 41;
    oscar.loading = "lazy";
    oscar.decoding = "async";
    row.appendChild(oscar);
  }

  return row;
}

function oscarCountFor(entry, config) {
  if (!config.showOscarCount) return 0;
  if (config.oscarCount) return config.oscarCount(entry);
  return entry.awards.length;
}

export function createCard(entry, onSelect, config) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = config.kind === "film" ? "card card--film" : "card";
  card.setAttribute("aria-haspopup", "dialog");

  const imageClass = config.kind === "film" ? "card-poster" : "avatar";
  const image = createImage(entry[config.imageField], imageClass, config.imageSize);

  const count = oscarCountFor(entry, config);

  card.appendChild(image);
  card.appendChild(createSpan(entry.name, "person-name"));
  if (count > 0) {
    const labels = config.oscarLabels ? config.oscarLabels(entry) : [];
    card.appendChild(createOscarCount(count, "oscar-count", labels));
  }
  card.appendChild(createSpan(awardYears(entry), "award-years"));
  card.addEventListener("click", () => onSelect(entry, image));
  return card;
}

export function renderList(container, entries, onSelect, config) {
  const fragment = document.createDocumentFragment();

  entries.forEach((entry) => fragment.appendChild(createCard(entry, onSelect, config)));
  container.replaceChildren(fragment);
}

export function renderEmpty(container, message) {
  const paragraph = document.createElement("p");
  paragraph.className = "empty-message";
  paragraph.textContent = message;
  container.replaceChildren(paragraph);
}
