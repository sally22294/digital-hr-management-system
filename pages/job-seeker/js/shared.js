(function () {
  const root = document.querySelector("[data-job-seeker-page]");

  const translate = (key) => window.HRLocalization.translate(key);
  const language = () => window.HRLocalization.getLanguage();

  function createAlert(type, titleKey, messageKey) {
    const alert = window.HRFeedback.createAlert({
      type,
      title: translate(titleKey),
      message: translate(messageKey)
    });
    const title = alert.querySelector(".ui-alert__title");
    const message = alert.querySelector(".ui-alert__message");
    if (title) title.dataset.i18n = titleKey;
    if (message) message.dataset.i18n = messageKey;
    return alert;
  }

  function showAlert(container, type, titleKey, messageKey) {
    if (container) container.replaceChildren(createAlert(type, titleKey, messageKey));
  }

  function renderState(container, titleKey, messageKey, actionKey, actionHref) {
    container.hidden = false;
    const state = window.HRFeedback.createEmptyState({
      icon: "!",
      title: translate(titleKey),
      titleKey,
      description: translate(messageKey),
      descriptionKey: messageKey
    });

    if (actionKey && actionHref) {
      const link = document.createElement("a");
      link.className = "public-button public-button--gold";
      link.href = actionHref;
      link.dataset.i18n = actionKey;
      link.textContent = translate(actionKey);
      state.appendChild(link);
    }

    container.replaceChildren(state);
  }

  function getVacancyId() {
    const params = new URLSearchParams(window.location.search);
    return {
      provided: params.has("id"),
      value: params.get("id")
    };
  }

  async function resolveVacancyContext() {
    const id = getVacancyId();
    if (!id.provided) {
      return { provided: false, id: null, vacancy: null, invalid: false };
    }

    if (!id.value) {
      return { provided: true, id: id.value, vacancy: null, invalid: true };
    }

    const vacancy = await window.HRPublicSiteService.getVacancyById(id.value);
    return {
      provided: true,
      id: id.value,
      vacancy,
      invalid: !vacancy
    };
  }

  function withVacancyId(page, vacancyId) {
    return page + (vacancyId == null ? "" : "?id=" + encodeURIComponent(vacancyId));
  }

  function normalizeCode(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
  }

  function localizedCode(prefix, value) {
    const key = prefix + normalizeCode(value);
    const result = translate(key);
    return result === key ? String(value || "") : result;
  }

  function getVacancyLabels(vacancy) {
    const display = vacancy.display || {};
    return {
      title: localizedCode("publicPosition_", vacancy.position && vacancy.position.PositionName),
      department: localizedCode("publicDepartment_", vacancy.department && vacancy.department.DepartmentName),
      location: localizedCode("publicBranch_", vacancy.branch && vacancy.branch.BranchName),
      employmentType: localizedCode("publicEmployment_", display.employmentType),
      company: display.companyNameKey ? translate(display.companyNameKey) : ""
    };
  }

  function formatBytes(bytes) {
    const locale = language();
    if (bytes >= 1024 * 1024) {
      const value = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
        .format(bytes / (1024 * 1024));
      return value + " " + translate("jobSeekerMegabytes");
    }
    if (bytes >= 1024) {
      const value = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })
        .format(bytes / 1024);
      return value + " " + translate("jobSeekerKilobytes");
    }
    return new Intl.NumberFormat(locale).format(bytes) + " " + translate("jobSeekerBytes");
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return translate("jobSeekerDateUnavailable");
    return new Intl.DateTimeFormat(language(), { dateStyle: "medium" }).format(date);
  }

  function updateAccountNavigation() {
    if (!root) return;
    const signInLinks = root.querySelectorAll("[data-candidate-sign-in]");
    const candidateNames = root.querySelectorAll("[data-candidate-name]");
    const logoutButtons = root.querySelectorAll("[data-candidate-logout]");
    if (!signInLinks.length || !candidateNames.length || !logoutButtons.length) return;

    try {
      const candidate = window.HRJobSeekerAuthService.getCurrentCandidate();
      signInLinks.forEach((link) => { link.hidden = Boolean(candidate); });
      candidateNames.forEach((name) => {
        name.hidden = !candidate;
        name.textContent = candidate ? candidate.fullName : "";
      });
      logoutButtons.forEach((button) => { button.hidden = !candidate; });
    } catch (error) {
      console.error("Could not read the mock candidate session.", error);
      showAlert(
        root.querySelector("#jobSeekerGlobalStatus"),
        "error",
        "jobSeekerErrorTitle",
        "jobSeekerStorageError"
      );
    }
  }

  if (root) {
    root.addEventListener("click", (event) => {
      const button = event.target.closest("[data-candidate-logout]");
      if (!button) return;

      try {
        window.HRJobSeekerAuthService.logout();
        window.location.assign("./login.html");
      } catch (error) {
        console.error("Could not end the mock candidate session.", error);
        showAlert(
          root.querySelector("#jobSeekerGlobalStatus"),
          "error",
          "jobSeekerErrorTitle",
          "jobSeekerStorageError"
        );
      }
    });
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-password-toggle]");
    if (!button || !root || !root.contains(button)) return;

    const input = document.getElementById(button.dataset.passwordToggle);
    if (!input) return;

    const isVisible = input.type === "password";
    input.type = isVisible ? "text" : "password";
    button.setAttribute("aria-pressed", String(isVisible));
    button.dataset.i18n = isVisible ? "jobSeekerHidePassword" : "jobSeekerShowPassword";
    button.dataset.i18nAriaLabel = button.dataset.i18n;
    button.setAttribute("aria-label", translate(button.dataset.i18n));
    button.textContent = translate(button.dataset.i18n);
  });

  window.addEventListener("hr:languagechange", updateAccountNavigation);
  if (root) updateAccountNavigation();

  window.HRJobSeekerPages = {
    root,
    translate,
    language,
    createAlert,
    showAlert,
    renderState,
    getVacancyId,
    resolveVacancyContext,
    withVacancyId,
    getVacancyLabels,
    formatBytes,
    formatDate
  };
})();
