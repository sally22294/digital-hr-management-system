window.HREmployerCompanySettings = (function () {
  const generalFields = [
    {
      name: "defaultLanguage",
      labelKey: "employerSettingsDefaultLanguage",
      options: [
        { value: "en", labelKey: "employerSettingsLanguageEnglish" },
        { value: "ar", labelKey: "employerSettingsLanguageArabic" }
      ]
    },
    {
      name: "timeZone",
      labelKey: "employerSettingsTimeZone",
      options: [
        { value: "America/Los_Angeles", labelKey: "employerTimeZoneLosAngeles" },
        { value: "America/New_York", labelKey: "employerTimeZoneNewYork" },
        { value: "Asia/Riyadh", labelKey: "employerTimeZoneRiyadh" },
        { value: "Asia/Dubai", labelKey: "employerTimeZoneDubai" },
        { value: "Europe/London", labelKey: "employerTimeZoneLondon" },
        { value: "UTC", labelKey: "employerTimeZoneUtc" }
      ]
    },
    {
      name: "dateFormat",
      labelKey: "employerSettingsDateFormat",
      options: [
        { value: "DD/MM/YYYY", labelKey: "employerDateFormatDayFirst" },
        { value: "MM/DD/YYYY", labelKey: "employerDateFormatMonthFirst" },
        { value: "YYYY-MM-DD", labelKey: "employerDateFormatIso" }
      ]
    }
  ];
  const notificationFields = [
    {
      name: "newApplications",
      labelKey: "employerNotificationNewApplications",
      descriptionKey: "employerNotificationNewApplicationsDescription"
    },
    {
      name: "leaveRequests",
      labelKey: "employerNotificationLeaveRequests",
      descriptionKey: "employerNotificationLeaveRequestsDescription"
    },
    {
      name: "systemUpdates",
      labelKey: "employerNotificationSystemUpdates",
      descriptionKey: "employerNotificationSystemUpdatesDescription"
    }
  ];

  let activeRoot = null;
  let savedSettings = null;
  let editing = false;
  let loading = false;
  let languageListenerBound = false;
  let routeGuardBound = false;

  function translate(key) {
    return window.HRLocalization ? window.HRLocalization.translate(key) : key;
  }

  function currentSettings(root) {
    const form = root.querySelector("[data-company-settings-form]");
    return {
      defaultLanguage: form.elements.defaultLanguage.value,
      timeZone: form.elements.timeZone.value,
      dateFormat: form.elements.dateFormat.value,
      notifications: {
        newApplications: form.elements.newApplications.checked,
        leaveRequests: form.elements.leaveRequests.checked,
        systemUpdates: form.elements.systemUpdates.checked
      }
    };
  }

  function renderGeneralFields(root, settings, errors) {
    const container = root.querySelector("[data-settings-general-fields]");
    const fields = generalFields.map((field) => {
      const wrapper = window.HRFormFields.create({
        id: "employer-settings-" + field.name,
        name: field.name,
        label: translate(field.labelKey),
        type: "select",
        value: settings[field.name],
        required: true,
        disabled: !editing,
        helpText: field.name === "defaultLanguage" ? translate("employerSettingsDefaultLanguageHelp") : "",
        options: field.options.map((option) => ({
          value: option.value,
          label: translate(option.labelKey)
        })),
        error: errors[field.name] ? translate("employerSettingsErrorRequired") : ""
      });
      wrapper.querySelector(".form-field__control").dataset.settingsField = "";
      return wrapper;
    });
    container.replaceChildren(...fields);
  }

  function renderNotifications(root, settings) {
    const container = root.querySelector("[data-settings-notifications]");
    const rows = notificationFields.map((field) => {
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      const copy = document.createElement("span");
      const title = document.createElement("strong");
      const description = document.createElement("small");

      label.className = "employer-notification";
      checkbox.type = "checkbox";
      checkbox.name = field.name;
      checkbox.checked = settings.notifications[field.name];
      checkbox.disabled = !editing;
      checkbox.dataset.settingsField = "";
      title.textContent = translate(field.labelKey);
      description.textContent = translate(field.descriptionKey);
      copy.className = "employer-notification__copy";
      description.className = "employer-notification__description";
      copy.append(title, description);
      label.append(checkbox, copy);
      return label;
    });
    container.replaceChildren(...rows);
  }

  function renderForm(root, settings, errors) {
    renderGeneralFields(root, settings, errors || {});
    renderNotifications(root, settings);
  }

  function setEditing(root, enabled) {
    editing = enabled;
    root.querySelectorAll("[data-settings-field]").forEach((control) => {
      control.disabled = !enabled;
    });
    root.querySelector("[data-settings-edit]").hidden = enabled;
    root.querySelector("[data-settings-cancel]").hidden = !enabled;
    root.querySelector("[data-settings-save]").hidden = !enabled;
  }

  function setStatus(root, content) {
    root.querySelector("[data-company-settings-status]").replaceChildren(content);
  }

  function showStorageError(root, error) {
    console.error("Could not load or save Employer company settings demo data.", error);
    setStatus(root, window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerCompanySettingsErrorTitle"),
      message: translate("employerCompanyStorageError")
    }));
  }

  function clearDraft(root) {
    const form = root.querySelector("[data-company-settings-form]");
    form.dataset.validationAttempted = "";
    renderForm(root, savedSettings, {});
    setEditing(root, false);
  }

  function isDirty() {
    return Boolean(
      activeRoot &&
      savedSettings &&
      editing &&
      JSON.stringify(currentSettings(activeRoot)) !== JSON.stringify(savedSettings)
    );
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
        if (!activeRoot || !activeRoot.isConnected || loading || !savedSettings) return;
        const draft = editing ? currentSettings(activeRoot) : savedSettings;
        const errors = activeRoot.querySelector("[data-company-settings-form]").dataset.validationAttempted
          ? window.HREmployerCompanyService.validateCompanySettings(draft).errors
          : {};
        renderForm(activeRoot, draft, errors);
      });
      languageListenerBound = true;
    }
  }

  function bindPage(root) {
    const form = root.querySelector("[data-company-settings-form]");
    form.noValidate = true;
    root.querySelector("[data-settings-edit]").addEventListener("click", () => {
      setEditing(root, true);
    });
    root.querySelector("[data-settings-cancel]").addEventListener("click", () => {
      clearDraft(root);
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const draft = currentSettings(root);
      const validation = window.HREmployerCompanyService.validateCompanySettings(draft);
      form.dataset.validationAttempted = "true";
      renderForm(root, draft, validation.errors);
      setEditing(root, true);
      if (!validation.valid) {
        const firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      try {
        savedSettings = await window.HREmployerCompanyService.saveCompanySettings(draft);
        form.dataset.validationAttempted = "";
        renderForm(root, savedSettings, {});
        setEditing(root, false);
        window.HRFeedback.showToast(translate("employerSettingsSaveSuccess"), {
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
    savedSettings = null;
    editing = false;
    loading = true;
    bindSharedListeners();
    setStatus(root, window.HRFeedback.createLoadingState(translate("employerCompanySettingsLoading")));
    bindPage(root);
    root.querySelector("[data-company-settings-form]").hidden = true;
    try {
      savedSettings = await window.HREmployerCompanyService.getCompanySettings();
      if (root !== activeRoot) return;
      renderForm(root, savedSettings, {});
      setEditing(root, false);
      root.querySelector("[data-company-settings-form]").hidden = false;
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
