(function () {
  const form = document.getElementById("publicContactForm");
  const status = document.getElementById("publicContactFormStatus");
  if (!form || !status) return;

  const fields = [
    { control: form.elements.fullName, errorKey: "publicContactNameRequired" },
    { control: form.elements.email, errorKey: "publicContactEmailRequired", invalidKey: "publicContactEmailInvalid" },
    { control: form.elements.subject, errorKey: "publicContactSubjectRequired" },
    { control: form.elements.message, errorKey: "publicContactMessageRequired" }
  ];
  let hasAttemptedSubmit = false;

  function translate(key) {
    return window.HRLocalization.translate(key);
  }

  function fieldError(field) {
    if (!field.control.value.trim()) return field.errorKey;
    if (field.invalidKey && field.control.validity.typeMismatch) return field.invalidKey;
    return "";
  }

  function updateFieldError(field) {
    const error = document.getElementById(field.control.id + "Error");
    const key = fieldError(field);
    field.control.setAttribute("aria-invalid", String(Boolean(key)));
    error.hidden = !key;

    if (key) {
      error.dataset.i18n = key;
      error.textContent = translate(key);
    } else {
      delete error.dataset.i18n;
      error.textContent = "";
    }

    return Boolean(key);
  }

  function createFeedback(type, titleKey, messageKey) {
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

  form.noValidate = true;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    hasAttemptedSubmit = true;
    let firstInvalidField = null;

    fields.forEach((field) => {
      if (updateFieldError(field) && !firstInvalidField) {
        firstInvalidField = field.control;
      }
    });

    if (firstInvalidField) {
      status.replaceChildren(createFeedback(
        "error",
        "publicContactFormErrorTitle",
        "publicContactFormErrorText"
      ));
      firstInvalidField.focus();
      return;
    }

    form.reset();
    hasAttemptedSubmit = false;
    status.replaceChildren(createFeedback(
      "success",
      "publicContactSuccessTitle",
      "publicContactSuccessText"
    ));
  });

  form.addEventListener("input", (event) => {
    const field = fields.find((item) => item.control === event.target);
    if (field && hasAttemptedSubmit) updateFieldError(field);
    status.replaceChildren();
  });
})();
