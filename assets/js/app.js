(function () {
  const config = window.HRConfig;
  const shell = window.HRAppShell;

  function getStoredLanguage() {
    try {
      const savedLanguage = window.localStorage.getItem(config.storageKeys.language);
      return config.supportedLanguages.includes(savedLanguage)
        ? savedLanguage
        : config.defaultLanguage;
    } catch (error) {
      return config.defaultLanguage;
    }
  }

  function translate(key) {
    const language = document.documentElement.lang || config.defaultLanguage;
    const messages = window.HRMessages[language];
    return messages[key] || key;
  }

  function updateDocumentTitle() {
    if (window.HRRouter) {
      window.HRRouter.updateDocumentTitle();
      return;
    }

    const publicPage = document.querySelector("[data-public-page]");
    if (publicPage) {
      document.title = translate(publicPage.dataset.pageTitleKey) + " | " + translate("appName");
      return;
    }

    if (document.getElementById("publicSiteRoot")) {
      document.title = translate("publicDocumentTitle") + " | " + translate("appName");
    }
  }

  function applyLanguage(language, persist) {
    if (!config.supportedLanguages.includes(language)) return;

    const html = document.documentElement;
    const messages = window.HRMessages[language];

    html.setAttribute("lang", language);
    html.setAttribute("dir", window.HRFormatters.getDocumentDirection(language));

    document.querySelectorAll("[data-i18n]").forEach((element) => {
      const key = element.dataset.i18n;
      if (messages[key]) element.textContent = messages[key];
    });

    document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
      const key = element.dataset.i18nAriaLabel;
      if (messages[key]) element.setAttribute("aria-label", messages[key]);
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
      const key = element.dataset.i18nPlaceholder;
      if (messages[key]) element.setAttribute("placeholder", messages[key]);
    });

    document.querySelectorAll("[data-language]").forEach((button) => {
      const isActive = button.dataset.language === language;
      button.classList.toggle("language-button--active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });

    if (persist !== false) {
      try {
        window.localStorage.setItem(config.storageKeys.language, language);
      } catch (error) {
        // Language switching remains functional when storage is unavailable.
      }
    }

    updateDocumentTitle();
    window.dispatchEvent(new CustomEvent("hr:languagechange", {
      detail: { language }
    }));
  }

  function bindLanguageSwitching() {
    document.addEventListener("click", (event) => {
      const button = event.target.closest("[data-language]");
      if (button) applyLanguage(button.dataset.language);
    });
  }

  function bindPublicPageNavigation(root) {
    const toggle = root.querySelector(".public-menu-toggle");
    if (!toggle) return;

    function setMenuOpen(isOpen) {
      root.classList.toggle("public-site--menu-open", isOpen);
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute(
        "aria-label",
        translate(isOpen ? "publicMenuClose" : "publicMenuOpen")
      );
    }

    root.addEventListener("click", (event) => {
      if (event.target.closest(".public-menu-toggle")) {
        setMenuOpen(toggle.getAttribute("aria-expanded") !== "true");
      } else if (event.target.closest("[data-public-nav-link]")) {
        setMenuOpen(false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && root.classList.contains("public-site--menu-open")) {
        setMenuOpen(false);
        toggle.focus();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 960) setMenuOpen(false);
    });
  }

  function startPublicWebsite() {
    const publicRoot = document.getElementById("publicSiteRoot");
    document.documentElement.classList.add("public-active");

    if (publicRoot && window.HRPublicHome) {
      window.HRPublicHome.mount(publicRoot)
        .then(() => applyLanguage(window.HRLocalization.getLanguage(), false))
        .catch((error) => {
          console.error("Could not load the public homepage.", error);
          publicRoot.replaceChildren(window.HRFeedback.createAlert({
            type: "error",
            title: translate("publicHomeErrorTitle"),
            message: translate("publicHomeErrorText")
          }));
        });
      return;
    }

    const publicPage = document.querySelector("[data-public-page]");
    if (!publicPage) return;

    bindPublicPageNavigation(publicPage);
    publicPage.querySelectorAll("[data-current-year]").forEach((element) => {
      element.textContent = String(new Date().getFullYear());
    });
  }

  function bindSidebar() {
    const menuButton = document.getElementById("menuButton");
    const backdrop = document.getElementById("sidebarBackdrop");

    if (menuButton) {
      menuButton.addEventListener("click", () => {
        const appShell = document.getElementById("appShell");
        const isOpen = !appShell.classList.contains("app-shell--sidebar-open");
        shell.setSidebarOpen(isOpen);
      });
    }

    if (backdrop) {
      backdrop.addEventListener("click", () => shell.setSidebarOpen(false));
    }

    window.addEventListener("resize", () => {
      if (window.innerWidth > 820) shell.setSidebarOpen(false);
    });
  }

  window.HRLocalization = {
    getLanguage() {
      return document.documentElement.lang || config.defaultLanguage;
    },
    translate,
    apply: applyLanguage
  };

  applyLanguage(getStoredLanguage());
  bindLanguageSwitching();
  if (document.getElementById("appShell")) {
    bindSidebar();
    window.HRPlatformAuthService.initialize()
      .catch((error) => {
        console.error("Platform demo session could not be initialized.", error);
      })
      .then(() => window.HRRouter.start());
  } else {
    startPublicWebsite();
  }
})();
