(function () {
  const pages = window.HRJobSeekerPages;
  if (!pages || pages.root.dataset.jobSeekerPage !== "login") return;

  const form = pages.root.querySelector("#jobSeekerLoginForm");
  const status = pages.root.querySelector("#jobSeekerLoginStatus");
  const formPanel = pages.root.querySelector("#jobSeekerLoginPanel");
  const contextPanel = pages.root.querySelector("#jobSeekerLoginJobContext");
  const contextTitle = pages.root.querySelector("#jobSeekerLoginJobTitle");
  const contextCompany = pages.root.querySelector("#jobSeekerLoginCompany");
  const registerLink = pages.root.querySelector("#jobSeekerRegisterLink");
  let context = null;
  let contextId = null;
  let hasAttemptedSubmit = false;

  function renderVacancyContext() {
    if (!context || !contextPanel) return;
    const labels = pages.getVacancyLabels(context);
    contextTitle.textContent = labels.title;
    contextCompany.textContent = labels.company || pages.translate("jobSeekerCompanyUnavailable");
    contextPanel.hidden = false;
  }

  function fieldError(control) {
    if (!control.value.trim()) return control.name === "email"
      ? "jobSeekerEmailRequired"
      : "jobSeekerPasswordRequired";
    if (control.type === "email" && control.validity.typeMismatch) {
      return "jobSeekerEmailInvalid";
    }
    return "";
  }

  function updateField(control) {
    const error = pages.root.querySelector("#" + control.id + "Error");
    const key = fieldError(control);
    control.setAttribute("aria-invalid", String(Boolean(key)));
    error.hidden = !key;
    error.textContent = key ? pages.translate(key) : "";
    if (key) error.dataset.i18n = key;
    else delete error.dataset.i18n;
    return Boolean(key);
  }

  function renderErrorState(titleKey, messageKey) {
    formPanel.hidden = true;
    pages.renderState(
      pages.root.querySelector("#jobSeekerLoginState"),
      titleKey,
      messageKey,
      "jobSeekerBrowseJobs",
      "../public/jobs.html"
    );
  }

  async function initialize() {
    try {
      const resolved = await pages.resolveVacancyContext();
      if (resolved.invalid) {
        renderErrorState("jobSeekerInvalidJobTitle", "jobSeekerInvalidJobText");
        return;
      }

      context = resolved.vacancy;
      contextId = resolved.provided ? resolved.id : null;
      if (context) renderVacancyContext();
      registerLink.href = pages.withVacancyId("./register.html", contextId);

      if (window.HRJobSeekerAuthService.getCurrentCandidate()) {
        window.location.replace(
          contextId === null
            ? "./my-applications.html"
            : pages.withVacancyId("./apply.html", contextId)
        );
      }
    } catch (error) {
      console.error("Could not prepare the mock sign-in page.", error);
      renderErrorState("jobSeekerErrorTitle", "jobSeekerLoadError");
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    hasAttemptedSubmit = true;
    status.replaceChildren();

    const controls = [form.elements.email, form.elements.password];
    let firstInvalid = null;
    controls.forEach((control) => {
      if (updateField(control) && !firstInvalid) firstInvalid = control;
    });

    if (firstInvalid) {
      pages.showAlert(status, "error", "jobSeekerValidationTitle", "jobSeekerValidationText");
      firstInvalid.focus();
      return;
    }

    try {
      const result = window.HRJobSeekerAuthService.login(form.elements.email.value);
      if (!result.ok) {
        const key = result.reason === "account-not-found"
          ? "jobSeekerAccountNotFound"
          : "jobSeekerEmailInvalid";
        pages.showAlert(status, "error", "jobSeekerSignInErrorTitle", key);
        return;
      }

      form.elements.password.value = "";
      window.location.replace(
        contextId === null
          ? "./my-applications.html"
          : pages.withVacancyId("./apply.html", contextId)
      );
    } catch (error) {
      console.error("Mock sign-in could not be completed.", error);
      pages.showAlert(status, "error", "jobSeekerErrorTitle", "jobSeekerStorageError");
    }
  });

  form.addEventListener("input", (event) => {
    if (hasAttemptedSubmit && event.target.matches("input")) updateField(event.target);
    status.replaceChildren();
  });

  window.addEventListener("hr:languagechange", renderVacancyContext);
  initialize();
})();
