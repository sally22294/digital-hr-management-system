window.HRPageHeader = {
  create(options) {
    const config = options || {};
    const section = document.createElement("section");
    section.className = config.className || "page-heading";

    if (config.eyebrowKey) {
      const eyebrow = document.createElement("span");
      eyebrow.className = "page-heading__eyebrow";
      eyebrow.dataset.i18n = config.eyebrowKey;
      eyebrow.textContent = config.eyebrow || "";
      section.appendChild(eyebrow);
    }

    const title = document.createElement("h1");
    title.className = "page-heading__title";
    title.dataset.i18n = config.titleKey || "";
    title.textContent = config.title || "";
    section.appendChild(title);

    if (config.descriptionKey) {
      const description = document.createElement("p");
      description.className = "page-heading__description";
      description.dataset.i18n = config.descriptionKey;
      description.textContent = config.description || "";
      section.appendChild(description);
    }

    return section;
  }
};
