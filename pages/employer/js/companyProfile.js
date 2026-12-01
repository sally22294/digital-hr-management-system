window.HREmployerCompanyProfile = (function () {
  const fieldGroups = {
    basic: [
      { name: "companyName", labelKey: "employerProfileCompanyName", type: "text", required: true },
      { name: "industry", labelKey: "employerProfileIndustry", type: "text", required: true },
      {
        name: "companySize",
        labelKey: "employerProfileCompanySize",
        type: "select",
        required: true,
        options: [
          { value: "1-10", labelKey: "employerCompanySize1To10" },
          { value: "11-50", labelKey: "employerCompanySize11To50" },
          { value: "51-200", labelKey: "employerCompanySize51To200" },
          { value: "201-500", labelKey: "employerCompanySize201To500" },
          { value: "501+", labelKey: "employerCompanySize501Plus" }
        ]
      },
      { name: "yearEstablished", labelKey: "employerProfileYearEstablished", type: "number", required: true },
      { name: "description", labelKey: "employerProfileDescription", type: "textarea", required: true, rows: 4 }
    ],
    contact: [
      { name: "officialEmail", labelKey: "employerProfileOfficialEmail", type: "email", required: true },
      { name: "phoneNumber", labelKey: "employerProfilePhoneNumber", type: "tel", required: true },
      { name: "alternativePhoneNumber", labelKey: "employerProfileAlternativePhone", type: "tel" },
      { name: "websiteUrl", labelKey: "employerProfileWebsite", type: "url" }
    ],
    location: [
      { name: "country", labelKey: "employerProfileCountry", type: "text", required: true },
      { name: "city", labelKey: "employerProfileCity", type: "text", required: true },
      { name: "address", labelKey: "employerProfileAddress", type: "text", required: true },
      { name: "postalCode", labelKey: "employerProfilePostalCode", type: "text" }
    ]
  };
  const errorKeys = {
    required: "employerProfileErrorRequired",
    email: "employerProfileErrorEmail",
    phone: "employerProfileErrorPhone",
    website: "employerProfileErrorWebsite",
    invalid: "employerProfileErrorInvalid"
  };

  let activeRoot = null;
  let savedProfile = null;
  let editing = false;
  let loading = false;
  let languageListenerBound = false;
  let routeGuardBound = false;

  function translate(key) {
    return window.HRLocalization ? window.HRLocalization.translate(key) : key;
  }

  function cleanProfile(profile) {
    const result = {};
    Object.keys(profile).forEach((key) => {
      result[key] = typeof profile[key] === "string" ? profile[key].trim() : profile[key];
    });
    return result;
  }

  function currentProfile(root) {
    const form = root.querySelector("[data-company-profile-form]");
    const profile = {};
    Object.keys(fieldGroups).forEach((groupName) => {
      fieldGroups[groupName].forEach((field) => {
        profile[field.name] = form.elements[field.name].value;
      });
    });
    return cleanProfile(profile);
  }

  function renderError(wrapper, reason) {
    const control = wrapper.querySelector(".form-field__control");
    const errorId = control.id + "-error";
    let message = wrapper.querySelector(".form-field__error");
    if (!reason) {
      control.removeAttribute("aria-invalid");
      if (control.getAttribute("aria-describedby") === errorId) {
        control.removeAttribute("aria-describedby");
      }
      wrapper.classList.remove("form-field--invalid");
      if (message) message.remove();
      return;
    }

    control.setAttribute("aria-invalid", "true");
    control.setAttribute("aria-describedby", errorId);
    wrapper.classList.add("form-field--invalid");
    if (!message) {
      message = document.createElement("small");
      message.className = "form-field__error";
      message.id = errorId;
      message.setAttribute("role", "alert");
      wrapper.appendChild(message);
    }
    message.textContent = translate(errorKeys[reason] || "employerProfileErrorInvalid");
  }

  function displayErrors(root, errors) {
    root.querySelectorAll("[data-profile-field]").forEach((control) => {
      const wrapper = control.closest(".form-field");
      renderError(wrapper, errors[control.name]);
    });
  }

  function createField(field, value, disabled, errors) {
    const config = {
      id: "employer-profile-" + field.name,
      name: field.name,
      label: translate(field.labelKey),
      type: field.type,
      value,
      required: Boolean(field.required),
      disabled,
      rows: field.rows
    };
    if (field.options) {
      config.options = field.options.map((option) => ({
        value: option.value,
        label: translate(option.labelKey)
      }));
    }
    const wrapper = window.HRFormFields.create(config);
    const control = wrapper.querySelector(".form-field__control");
    if (field.name === "description") wrapper.classList.add("employer-form-field--wide");
    control.dataset.profileField = "";
    if (field.name === "yearEstablished") {
      control.min = "1800";
      control.max = String(new Date().getFullYear());
      control.step = "1";
    }
    if (errors[field.name]) renderError(wrapper, errors[field.name]);
    return wrapper;
  }

  function renderFields(root, profile, errors) {
    Object.keys(fieldGroups).forEach((groupName) => {
      const container = root.querySelector("[data-profile-" + groupName + "-fields]");
      const fields = fieldGroups[groupName].map((field) => (
        createField(field, profile[field.name], !editing, errors || {})
      ));
      container.replaceChildren(...fields);
    });
  }

  function initials(name) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();
  }

  function renderLogoPreview(root, companyName) {
    const preview = root.querySelector("[data-company-logo-preview]");
    const imageUrl = window.HREmployerCompanyService.getCompanyLogoPreview();
    preview.replaceChildren();
    preview.setAttribute("aria-label", translate("employerProfileLogoPreview"));

    if (imageUrl) {
      const image = document.createElement("img");
      image.className = "employer-logo-preview__image";
      image.src = imageUrl;
      image.alt = translate("employerProfileLogoPreview");
      preview.appendChild(image);
    } else {
      const mark = document.createElement("span");
      const placeholder = document.createElement("small");
      mark.className = "employer-logo-preview__mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = initials(companyName);
      placeholder.className = "employer-logo-preview__placeholder";
      placeholder.textContent = translate("employerProfileLogoPlaceholder");
      preview.append(mark, placeholder);
    }

    const removeButton = root.querySelector("[data-company-logo-remove]");
    removeButton.disabled = !editing || !imageUrl;
  }

  function setEditing(root, enabled) {
    editing = enabled;
    root.querySelectorAll("[data-profile-field], [name='companyLogo']").forEach((control) => {
      control.disabled = !enabled;
    });
    root.querySelector("[data-profile-edit]").hidden = enabled;
    root.querySelector("[data-profile-cancel]").hidden = !enabled;
    root.querySelector("[data-profile-save]").hidden = !enabled;
    renderLogoPreview(root, savedProfile ? savedProfile.companyName : "");
  }

  function setStatus(root, content) {
    const status = root.querySelector("[data-company-profile-status]");
    status.replaceChildren(content);
  }

  function showStorageError(root, error) {
    console.error("Could not load or save Employer company profile demo data.", error);
    setStatus(root, window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerCompanyProfileErrorTitle"),
      message: translate("employerCompanyStorageError")
    }));
  }

  function setLogoError(root, reason) {
    const error = root.querySelector("[data-company-logo-error]");
    const keys = {
      "missing-file": "employerLogoErrorMissing",
      "empty-file": "employerLogoErrorEmpty",
      "file-too-large": "employerLogoErrorTooLarge",
      "unsupported-file": "employerLogoErrorType",
      "preview-unavailable": "employerLogoErrorPreview"
    };
    error.textContent = reason ? translate(keys[reason] || "employerLogoErrorType") : "";
    error.hidden = !reason;
  }

  function clearDraft(root) {
    window.HREmployerCompanyService.cancelCompanyLogoChanges();
    const fileInput = root.querySelector("[name='companyLogo']");
    fileInput.value = "";
    setLogoError(root, "");
    root.querySelector("[data-company-profile-form]").dataset.validationAttempted = "";
    renderFields(root, savedProfile, {});
    setEditing(root, false);
  }

  function isDirty() {
    if (!activeRoot || !savedProfile || !editing) return false;
    const changed = JSON.stringify(currentProfile(activeRoot)) !== JSON.stringify(savedProfile);
    return changed || window.HREmployerCompanyService.hasPendingCompanyLogoChanges();
  }

  function handleBeforeRouteChange(event) {
    if (!isDirty()) return;
    if (!window.confirm(translate("employerCompanyUnsavedChangesConfirm"))) {
      event.preventDefault();
      return;
    }
    clearDraft(activeRoot);
  }

  function handleBeforeUnload(event) {
    if (!isDirty()) return;
    event.preventDefault();
    event.returnValue = "";
  }

  function bindSharedListeners() {
    if (!routeGuardBound) {
      window.addEventListener("hr:before-route-change", handleBeforeRouteChange);
      window.addEventListener("beforeunload", handleBeforeUnload);
      routeGuardBound = true;
    }
    if (!languageListenerBound) {
      window.addEventListener("hr:languagechange", () => {
        if (!activeRoot || !activeRoot.isConnected || loading || !savedProfile) return;
        const draft = editing ? currentProfile(activeRoot) : savedProfile;
        const errors = activeRoot.querySelector("[data-company-profile-form]").dataset.validationAttempted
          ? window.HREmployerCompanyService.validateCompanyProfile(draft).errors
          : {};
        renderFields(activeRoot, draft, errors);
        renderLogoPreview(activeRoot, savedProfile.companyName);
      });
      languageListenerBound = true;
    }
  }

  function bindPage(root) {
    const form = root.querySelector("[data-company-profile-form]");
    form.noValidate = true;
    root.querySelector("[data-profile-edit]").addEventListener("click", () => {
      setEditing(root, true);
    });
    root.querySelector("[data-profile-cancel]").addEventListener("click", () => {
      clearDraft(root);
    });
    root.querySelector("[data-company-logo-remove]").addEventListener("click", () => {
      window.HREmployerCompanyService.removeCompanyLogo();
      root.querySelector("[name='companyLogo']").value = "";
      setLogoError(root, "");
      renderLogoPreview(root, savedProfile.companyName);
    });
    root.querySelector("[name='companyLogo']").addEventListener("change", (event) => {
      const file = event.target.files[0];
      setLogoError(root, "");
      if (!file) return;
      const result = window.HREmployerCompanyService.stageCompanyLogo(file);
      if (!result.valid) {
        setLogoError(root, result.reason);
        event.target.value = "";
        return;
      }
      renderLogoPreview(root, savedProfile.companyName);
    });
    form.addEventListener("input", (event) => {
      const control = event.target.closest("[data-profile-field]");
      if (!control) return;
      if (form.dataset.validationAttempted) {
        const result = window.HREmployerCompanyService.validateCompanyProfile(currentProfile(root));
        displayErrors(root, result.errors);
      } else {
        renderError(control.closest(".form-field"), "");
      }
    });
    form.addEventListener("change", (event) => {
      const control = event.target.closest("[data-profile-field]");
      if (control && form.dataset.validationAttempted) {
        const result = window.HREmployerCompanyService.validateCompanyProfile(currentProfile(root));
        displayErrors(root, result.errors);
      }
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const draft = currentProfile(root);
      const result = window.HREmployerCompanyService.validateCompanyProfile(draft);
      form.dataset.validationAttempted = "true";
      displayErrors(root, result.errors);
      if (!result.valid) {
        const firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      try {
        savedProfile = await window.HREmployerCompanyService.saveCompanyProfile(draft);
        form.dataset.validationAttempted = "";
        renderFields(root, savedProfile, {});
        root.querySelector("[name='companyLogo']").value = "";
        setLogoError(root, "");
        setEditing(root, false);
        window.HRFeedback.showToast(translate("employerProfileSaveSuccess"), {
          type: "success",
          containerLabel: translate("notificationsLabel")
        });
      } catch (error) {
        showStorageError(root, error);
      }
    });
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    savedProfile = null;
    editing = false;
    loading = true;
    bindSharedListeners();
    setStatus(root, window.HRFeedback.createLoadingState(translate("employerCompanyProfileLoading")));
    bindPage(root);
    root.querySelector("[data-company-profile-form]").hidden = true;
    try {
      savedProfile = await window.HREmployerCompanyService.getCompanyProfile();
      if (root !== activeRoot) return;
      renderFields(root, savedProfile, {});
      renderLogoPreview(root, savedProfile.companyName);
      setEditing(root, false);
      root.querySelector("[data-company-profile-form]").hidden = false;
      setStatus(root, document.createDocumentFragment());
    } catch (error) {
      if (root !== activeRoot) return;
      showStorageError(root, error);
    } finally {
      loading = false;
    }
  }

  return { mount, hasUnsavedChanges: isDirty };
})();
