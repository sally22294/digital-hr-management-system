(function () {
  const pages = window.HRJobSeekerPages;
  if (!pages || pages.root.dataset.jobSeekerPage !== "register") return;

  const form = pages.root.querySelector("#jobSeekerRegisterForm");
  const status = pages.root.querySelector("#jobSeekerRegisterStatus");
  const formPanel = pages.root.querySelector("#jobSeekerRegisterPanel");
  const contextPanel = pages.root.querySelector("#jobSeekerRegisterJobContext");
  const contextTitle = pages.root.querySelector("#jobSeekerRegisterJobTitle");
  const contextCompany = pages.root.querySelector("#jobSeekerRegisterCompany");
  const loginLink = pages.root.querySelector("#jobSeekerLoginLink");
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
    if (control.name === "termsAccepted") {
      return control.checked ? "" : "jobSeekerTermsRequired";
    }
    const value = control.value.trim();
    if (!value) {
      const requiredKeys = {
        fullName: "jobSeekerNameRequired",
        email: "jobSeekerEmailRequired",
        phone: "jobSeekerPhoneRequired",
        password: "jobSeekerPasswordRequired",
        passwordConfirmation: "jobSeekerConfirmationRequired"
      };
      return requiredKeys[control.name] || "jobSeekerFieldRequired";
    }
    if (control.type === "email" && control.validity.typeMismatch) {
      return "jobSeekerEmailInvalid";
    }
    if (control.name === "password" && value.length < 8) {
      return "jobSeekerPasswordTooShort";
    }
    if (
      control.name === "passwordConfirmation" &&
      value !== form.elements.password.value
    ) {
      return "jobSeekerPasswordMismatch";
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
      pages.root.querySelector("#jobSeekerRegisterState"),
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
      loginLink.href = pages.withVacancyId("./login.html", contextId);

      if (window.HRJobSeekerAuthService.getCurrentCandidate()) {
        window.location.replace(
          contextId === null
            ? "./my-applications.html"
            : pages.withVacancyId("./apply.html", contextId)
        );
      }
    } catch (error) {
      console.error("Could not prepare the mock registration page.", error);
      renderErrorState("jobSeekerErrorTitle", "jobSeekerLoadError");
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    hasAttemptedSubmit = true;
    status.replaceChildren();

    const controls = [
      form.elements.fullName,
      form.elements.email,
      form.elements.phone,
      form.elements.password,
      form.elements.passwordConfirmation,
      form.elements.termsAccepted
    ];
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
      const result = window.HRJobSeekerAuthService.register({
        fullName: form.elements.fullName.value,
        email: form.elements.email.value,
        phone: form.elements.phone.value
      });

      if (!result.ok) {
        const key = result.reason === "email-exists"
          ? "jobSeekerEmailExists"
          : "jobSeekerRegistrationError";
        pages.showAlert(status, "error", "jobSeekerRegistrationErrorTitle", key);
        return;
      }

      form.elements.password.value = "";
      form.elements.passwordConfirmation.value = "";
      window.location.replace(
        contextId === null
          ? "./my-applications.html"
          : pages.withVacancyId("./apply.html", contextId)
      );
    } catch (error) {
      console.error("Mock candidate registration could not be completed.", error);
      pages.showAlert(status, "error", "jobSeekerErrorTitle", "jobSeekerStorageError");
    }
  });

  form.addEventListener("input", (event) => {
    if (hasAttemptedSubmit && event.target.matches("input")) {
      updateField(event.target);
      if (event.target.name === "password") updateField(form.elements.passwordConfirmation);
    }
    status.replaceChildren();
  });

  form.elements.termsAccepted.addEventListener("change", () => {
    if (hasAttemptedSubmit) updateField(form.elements.termsAccepted);
  });

  window.addEventListener("hr:languagechange", renderVacancyContext);
  initialize();
})();
