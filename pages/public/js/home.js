window.HRPublicHome = (function () {
  let activeRoot = null;
  let revealObserver = null;
  let counterObserver = null;
  let vacancies = [];
  let languageChangeHandler = null;
  let keydownHandler = null;
  let resizeHandler = null;

  function translate(key, fallback) {
    const value = window.HRLocalization ? window.HRLocalization.translate(key) : key;
    return value === key ? fallback : value;
  }

  function normalizeCode(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
  }

  function localizedCode(prefix, code, fallback) {
    return translate(prefix + normalizeCode(code), fallback);
  }

  function createIcon(pathMarkup, className) {
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    icon.classList.add(className);
    icon.innerHTML = pathMarkup;
    return icon;
  }

  function createMetadataItem(iconMarkup, value) {
    const item = document.createElement("span");
    item.className = "public-job-card__meta-item";
    item.append(createIcon(iconMarkup, "public-job-card__meta-icon"));

    const text = document.createElement("span");
    text.textContent = value;
    item.appendChild(text);
    return item;
  }

  function createJobCard(item) {
    const article = document.createElement("article");
    article.className = "public-job-card reveal";

    const top = document.createElement("div");
    top.className = "public-job-card__top";

    const icon = document.createElement("span");
    icon.className = "public-job-card__icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = localizedCode(
      "publicDepartment_",
      item.department.DepartmentName,
      item.department.DepartmentName
    ).slice(0, 2);

    const type = document.createElement("span");
    type.className = "public-job-card__type";
    type.textContent = localizedCode(
      "publicEmployment_",
      item.display.employmentType,
      item.display.employmentType
    );
    top.append(icon, type);

    const title = document.createElement("h3");
    title.textContent = localizedCode(
      "publicPosition_",
      item.position.PositionName,
      item.position.PositionName
    );

    const metadata = document.createElement("div");
    metadata.className = "public-job-card__metadata";
    metadata.append(
      createMetadataItem(
        '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16M3 12h18"/>',
        localizedCode("publicDepartment_", item.department.DepartmentName, item.department.DepartmentName)
      ),
      createMetadataItem(
        '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/>',
        localizedCode(
          "publicBranch_",
          item.branch.BranchName,
          item.branch.BranchName
        )
      )
    );

    const footer = document.createElement("div");
    footer.className = "public-job-card__footer";
    const link = document.createElement("a");
    link.href = "./pages/public/job-details.html?id=" + encodeURIComponent(item.display.jobVacancyId);
    link.className = "public-text-link";
    link.append(
      document.createTextNode(translate("publicViewDetails", "View details")),
      createIcon('<path d="M5 12h14M13 6l6 6-6 6"/>', "public-text-link__icon")
    );
    footer.appendChild(link);

    article.append(top, title, metadata, footer);
    return article;
  }

  function renderVacancies() {
    if (!activeRoot) return;
    const list = activeRoot.querySelector("#publicJobList");
    if (!list) return;

    list.replaceChildren();
    if (!vacancies.length) {
      list.appendChild(window.HRFeedback.createEmptyState({
        title: translate("publicJobsEmptyTitle", "No sample openings are available."),
        description: translate("publicJobsEmptyText", "Please check again later.")
      }));
      return;
    }

    vacancies.forEach((vacancy) => list.appendChild(createJobCard(vacancy)));
    if (revealObserver) {
      list.querySelectorAll(".reveal").forEach((element) => revealObserver.observe(element));
    } else {
      list.querySelectorAll(".reveal").forEach((element) => element.classList.add("is-visible"));
    }
  }

  function setCounterValue(element, value, language) {
    element.textContent = new Intl.NumberFormat(language).format(value);
  }

  function initializeMotion(root) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const language = window.HRLocalization.getLanguage();
    const revealElements = root.querySelectorAll(".reveal");
    const counters = root.querySelectorAll("[data-counter]");

    if (reducedMotion || !("IntersectionObserver" in window)) {
      revealElements.forEach((element) => element.classList.add("is-visible"));
      counters.forEach((counter) => {
        setCounterValue(counter, Number(counter.dataset.counter), language);
      });
      return;
    }

    root.classList.add("public-site--motion-enabled");
    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12 });

    counters.forEach((counter) => {
      const target = Number(counter.dataset.counter);
      counter.textContent = "0";
      counterObserver = counterObserver || new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const element = entry.target;
          const total = Number(element.dataset.counter);
          const startTime = performance.now();
          const duration = 850;
          const frame = (now) => {
            const progress = Math.min((now - startTime) / duration, 1);
            const easedProgress = 1 - Math.pow(1 - progress, 3);
            setCounterValue(
              element,
              Math.round(total * easedProgress),
              window.HRLocalization.getLanguage()
            );
            if (progress < 1) window.requestAnimationFrame(frame);
          };
          window.requestAnimationFrame(frame);
          observer.unobserve(element);
        });
      }, { threshold: 0.45 });

      revealObserver.observe(counter);
      counterObserver.observe(counter);
    });

    revealElements.forEach((element) => revealObserver.observe(element));
  }

  function setMenuOpen(root, isOpen) {
    const toggle = root.querySelector(".public-menu-toggle");
    root.classList.toggle("public-site--menu-open", isOpen);
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.setAttribute(
      "aria-label",
      translate(isOpen ? "publicMenuClose" : "publicMenuOpen", isOpen ? "Close menu" : "Open menu")
    );
  }

  function bindInteractions(root) {
    root.addEventListener("click", (event) => {
      const toggle = event.target.closest(".public-menu-toggle");
      if (toggle) {
        setMenuOpen(root, toggle.getAttribute("aria-expanded") !== "true");
        return;
      }

      if (event.target.closest("[data-public-nav-link]")) {
        setMenuOpen(root, false);
      }
    });

    keydownHandler = (event) => {
      if (event.key === "Escape" && root.classList.contains("public-site--menu-open")) {
        setMenuOpen(root, false);
        root.querySelector(".public-menu-toggle").focus();
      }
    };
    document.addEventListener("keydown", keydownHandler);

    resizeHandler = () => {
      if (window.innerWidth > 960 && root.classList.contains("public-site--menu-open")) {
        setMenuOpen(root, false);
      }
    };
    window.addEventListener("resize", resizeHandler);

    languageChangeHandler = (event) => {
      if (!activeRoot || !activeRoot.contains(root)) return;
      renderVacancies();
      root.querySelectorAll("[data-counter]").forEach((counter) => {
        setCounterValue(counter, Number(counter.dataset.counter), event.detail.language);
      });
      if (root.classList.contains("public-site--menu-open")) setMenuOpen(root, true);
    };
    window.addEventListener("hr:languagechange", languageChangeHandler);
  }

  async function loadVacancies(root) {
    try {
      vacancies = await window.HRPublicSiteService.getLatestVacancies();
      if (activeRoot !== root) return;
      renderVacancies();
    } catch (error) {
      if (activeRoot !== root) return;
      console.error("Could not load the public vacancy demo data.", error);
      const list = root.querySelector("#publicJobList");
      list.replaceChildren(window.HRFeedback.createAlert({
        type: "error",
        title: translate("publicJobsErrorTitle", "Sample openings could not be loaded."),
        message: translate("publicJobsErrorText", "Refresh the page to try again.")
      }));
    }
  }

  async function mount(container) {
    unmount();
    activeRoot = container;

    const response = await fetch("./pages/public/home.html");
    if (!response.ok) {
      throw new Error("Unable to load public homepage markup (" + response.status + ").");
    }
    const markup = await response.text();
    if (activeRoot !== container) return;

    const parsedDocument = new DOMParser().parseFromString(markup, "text/html");
    parsedDocument.querySelectorAll("script").forEach((script) => script.remove());
    const root = parsedDocument.body.querySelector("[data-public-site]");
    if (!root) throw new Error("The public homepage markup has no site root.");
    container.replaceChildren(root);
    root.querySelectorAll("[data-current-year]").forEach((element) => {
      element.textContent = String(new Date().getFullYear());
    });
    bindInteractions(root);
    initializeMotion(root);
    await loadVacancies(root);
  }

  function unmount() {
    if (languageChangeHandler) {
      window.removeEventListener("hr:languagechange", languageChangeHandler);
      languageChangeHandler = null;
    }
    if (keydownHandler) {
      document.removeEventListener("keydown", keydownHandler);
      keydownHandler = null;
    }
    if (resizeHandler) {
      window.removeEventListener("resize", resizeHandler);
      resizeHandler = null;
    }
    if (revealObserver) revealObserver.disconnect();
    if (counterObserver) counterObserver.disconnect();
    revealObserver = null;
    counterObserver = null;
    vacancies = [];
    if (activeRoot) activeRoot.replaceChildren();
    activeRoot = null;
  }

  return { mount, unmount };
})();
