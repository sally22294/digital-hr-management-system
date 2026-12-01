window.HREmployerBranches = (function () {
  const statusKeys = {
    active: "employerBranchesStatusActive",
    inactive: "employerBranchesStatusInactive"
  };
  const summaryDefinitions = [
    { key: "totalBranches", labelKey: "employerBranchesTotal" },
    { key: "activeBranches", labelKey: "employerBranchesActive" },
    { key: "inactiveBranches", labelKey: "employerBranchesInactive" }
  ];
  const fieldDefinitions = [
    {
      name: "name",
      type: "text",
      labelKey: "employerBranchesFieldName",
      placeholderKey: "employerBranchesNamePlaceholder",
      required: true,
      errorKeys: { required: "employerBranchesRequired" }
    },
    {
      name: "code",
      type: "text",
      labelKey: "employerBranchesFieldCode",
      placeholderKey: "employerBranchesCodePlaceholder",
      required: true,
      errorKeys: {
        required: "employerBranchesRequired",
        duplicate: "employerBranchesDuplicateCode"
      }
    },
    {
      name: "country",
      type: "text",
      labelKey: "employerBranchesFieldCountry",
      placeholderKey: "employerBranchesCountryPlaceholder",
      required: true,
      errorKeys: { required: "employerBranchesRequired" }
    },
    {
      name: "city",
      type: "text",
      labelKey: "employerBranchesFieldCity",
      placeholderKey: "employerBranchesCityPlaceholder",
      required: true,
      errorKeys: { required: "employerBranchesRequired" }
    },
    {
      name: "address",
      type: "textarea",
      rows: 3,
      labelKey: "employerBranchesFieldAddress",
      placeholderKey: "employerBranchesAddressPlaceholder",
      required: true,
      errorKeys: { required: "employerBranchesRequired" }
    },
    {
      name: "contactPhone",
      type: "tel",
      labelKey: "employerBranchesFieldPhone",
      placeholderKey: "employerBranchesPhonePlaceholder",
      errorKeys: { phone: "employerBranchesInvalidPhone" }
    },
    {
      name: "contactEmail",
      type: "email",
      labelKey: "employerBranchesFieldEmail",
      placeholderKey: "employerBranchesEmailPlaceholder",
      errorKeys: { email: "employerBranchesInvalidEmail" }
    }
  ];

  let activeRoot = null;
  let filters = { search: "", status: "", country: "", city: "" };
  let selectedBranch = null;
  let formState = null;
  let requestVersion = 0;
  let viewState = "idle";
  let languageListenerBound = false;
  let filterOptionsSignature = null;

  function translate(key) {
    return window.HRLocalization
      ? window.HRLocalization.translate(key)
      : key;
  }

  function currentLanguage() {
    return document.documentElement.lang || "en";
  }

  function formatNumber(value) {
    return new Intl.NumberFormat(currentLanguage()).format(value);
  }

  function formatDate(value) {
    const date = new Date(value + "T12:00:00");
    if (Number.isNaN(date.getTime())) return translate("employerBranchesNotProvided");
    return new Intl.DateTimeFormat(currentLanguage(), { dateStyle: "medium" }).format(date);
  }

  function createStatusBadge(status) {
    if (!statusKeys[status]) {
      throw new Error("Unsupported Employer branch status: " + status);
    }
    const badge = document.createElement("span");
    badge.className = "super-admin-status-chip employer-branch-status employer-branch-status--" + status;
    badge.textContent = translate(statusKeys[status]);
    return badge;
  }

  function renderSummary(root, summary) {
    const container = root.querySelector("[data-branches-summary]");
    const cards = summaryDefinitions.map((definition) => {
      const card = document.createElement("article");
      const heading = document.createElement("div");
      const label = document.createElement("h2");
      const value = document.createElement("p");
      card.className = "super-admin-stat-card employer-branch-summary-card";
      heading.className = "super-admin-stat-card__top";
      label.className = "super-admin-stat-card__label";
      label.textContent = translate(definition.labelKey);
      value.className = "super-admin-stat-card__value";
      value.textContent = formatNumber(summary[definition.key]);
      heading.appendChild(label);
      card.append(heading, value);
      return card;
    });
    container.replaceChildren(...cards);
  }

  function createFilterControls(root, options) {
    const countries = options.countries || [];
    const cities = options.cities || [];
    filterOptionsSignature = JSON.stringify({ countries, cities });
    const container = root.querySelector("[data-branches-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "employer-branch-search",
      label: translate("employerBranchesSearchLabel"),
      placeholder: translate("employerBranchesSearchPlaceholder"),
      value: filters.search
    });
    const status = window.HRFilterBar.createStatus({
      name: "employer-branch-status",
      label: translate("employerBranchesStatusLabel"),
      placeholder: translate("employerBranchesAnyStatus"),
      value: filters.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      }))
    });
    const country = window.HRFilterBar.createStatus({
      name: "employer-branch-country",
      label: translate("employerBranchesCountryFilterLabel"),
      placeholder: translate("employerBranchesAnyCountry"),
      value: filters.country,
      options: countries.map((value) => ({ value, label: value }))
    });
    const city = window.HRFilterBar.createStatus({
      name: "employer-branch-city",
      label: translate("employerBranchesCityFilterLabel"),
      placeholder: translate("employerBranchesAnyCity"),
      value: filters.city,
      options: cities.map((value) => ({ value, label: value }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("employerBranchesClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", status: "", country: "", city: "" };
      createFilterControls(root, { countries, cities });
      loadOverview(root);
    });

    [search.querySelector("input"), status.querySelector("select"),
      country.querySelector("select"), city.querySelector("select")]
      .forEach((control) => {
        control.addEventListener(control.tagName === "INPUT" ? "input" : "change", () => {
          filters = {
            search: search.querySelector("input").value,
            status: status.querySelector("select").value,
            country: country.querySelector("select").value,
            city: city.querySelector("select").value
          };
          loadOverview(root);
        });
      });

    container.replaceChildren(window.HRFilterBar.createLayout(
      [search, status, country, city, clear],
      { label: translate("employerBranchesFiltersLabel") }
    ));
  }

  function renderCount(root, count) {
    root.querySelector("[data-branches-count]").textContent = translate(
      "employerBranchesResultCount"
    ).replace("{count}", formatNumber(count));
  }

  function createTable(root, branches) {
    const table = window.HRDataTable.create({
      label: translate("employerBranchesTableLabel"),
      pageSize: 8,
      emptyTitle: translate("employerBranchesEmptyTitle"),
      emptyMessage: translate("employerBranchesEmptyText"),
      actionsLabel: translate("actionsLabel"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "name",
          label: translate("employerBranchesColumnName"),
          sortable: true,
          render: (branch) => {
            const name = document.createElement("strong");
            name.className = "employer-branches__name";
            name.textContent = branch.name;
            return name;
          }
        },
        {
          key: "code",
          label: translate("employerBranchesColumnCode"),
          sortable: true
        },
        {
          key: "country",
          label: translate("employerBranchesColumnCountry"),
          sortable: true
        },
        {
          key: "city",
          label: translate("employerBranchesColumnCity"),
          sortable: true
        },
        {
          key: "address",
          label: translate("employerBranchesColumnAddress"),
          render: (branch) => {
            const address = document.createElement("span");
            address.className = "employer-branches__address";
            address.textContent = branch.address;
            return address;
          }
        },
        {
          key: "status",
          label: translate("employerBranchesColumnStatus"),
          sortable: true,
          render: (branch) => createStatusBadge(branch.status)
        },
        {
          key: "createdAt",
          label: translate("employerBranchesColumnCreated"),
          sortable: true,
          sortValue: (branch) => branch.createdAt,
          render: (branch) => {
            const time = document.createElement("time");
            time.dateTime = branch.createdAt;
            time.textContent = formatDate(branch.createdAt);
            return time;
          }
        }
      ],
      rows: branches,
      actions: (branch) => [
        {
          label: translate("employerBranchesView"),
          ariaLabel: translate("employerBranchesView") + ": " + branch.name,
          onClick: () => openDetails(root, branch.mockId)
        },
        {
          label: translate("employerBranchesEdit"),
          ariaLabel: translate("employerBranchesEdit") + ": " + branch.name,
          onClick: () => openEditForm(root, branch.mockId)
        },
        {
          label: translate(branch.status === "active"
            ? "employerBranchesDeactivate"
            : "employerBranchesActivate"),
          ariaLabel: translate(branch.status === "active"
            ? "employerBranchesDeactivate"
            : "employerBranchesActivate") + ": " + branch.name,
          onClick: () => confirmStatusChange(root, branch)
        },
        {
          label: translate("employerBranchesDelete"),
          ariaLabel: translate("employerBranchesDelete") + ": " + branch.name,
          onClick: () => confirmDelete(root, branch)
        }
      ]
    });
    root.querySelector("[data-branches-table]").replaceChildren(table);
  }

  function clearStatus(root) {
    root.querySelector("[data-branches-status]").replaceChildren();
  }

  function showLoading(root) {
    root.querySelector("[data-branches-status]").replaceChildren(
      window.HRFeedback.createLoadingState(translate("employerBranchesLoading"))
    );
    root.querySelector("[data-branches-count]").textContent = "";
    root.querySelector("[data-branches-summary]").replaceChildren();
    root.querySelector("[data-branches-table]").replaceChildren();
    root.querySelector("[data-branches-add]").disabled = true;
  }

  function showError(root) {
    root.querySelector("[data-branches-status]").replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerBranchesLoadErrorTitle"),
      message: translate("employerBranchesLoadErrorText")
    }));
    root.querySelector("[data-branches-count]").textContent = "";
    root.querySelector("[data-branches-summary]").replaceChildren();
    root.querySelector("[data-branches-table]").replaceChildren();
    root.querySelector("[data-branches-add]").disabled = true;
  }

  async function loadOverview(root) {
    const version = ++requestVersion;
    try {
      const overview = await window.HREmployerBranchesService.getBranchOverview(filters);
      if (root !== activeRoot || version !== requestVersion) return;
      viewState = "ready";
      const options = { countries: overview.countries, cities: overview.cities };
      let locationFilterChanged = false;
      if (filters.country && !options.countries.includes(filters.country)) {
        filters.country = "";
        filters.city = "";
        locationFilterChanged = true;
      } else if (filters.city && !options.cities.includes(filters.city)) {
        filters.city = "";
        locationFilterChanged = true;
      }
      filterOptions = options;
      if (locationFilterChanged) {
        createFilterControls(root, options);
        return loadOverview(root);
      }
      root.querySelector("[data-branches-add]").disabled = false;
      clearStatus(root);
      renderSummary(root, overview.summary);
      renderCount(root, overview.branches.length);
      createTable(root, overview.branches);
      if (filterOptionsSignature !== JSON.stringify(options)) {
        createFilterControls(root, options);
      }
    } catch (error) {
      console.error("Could not load Employer branch presentation data.", error);
      if (root !== activeRoot || version !== requestVersion) return;
      viewState = "error";
      showError(root);
    }
  }

  function setDetailRow(list, labelKey, value) {
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = translate(labelKey);
    description.append(value instanceof Node ? value : document.createTextNode(value));
    list.append(term, description);
  }

  function renderDetails(dialog, branch) {
    const heading = document.createElement("h2");
    const details = document.createElement("dl");
    const actions = document.createElement("div");
    const close = document.createElement("button");
    heading.id = "employer-branch-detail-heading";
    heading.textContent = branch.name;
    dialog.setAttribute("aria-labelledby", heading.id);
    details.className = "super-admin-company-dialog__details";
    actions.className = "ui-dialog__actions";
    close.type = "button";
    close.className = "ui-button ui-button--secondary";
    close.textContent = translate("employerBranchesClose");
    close.addEventListener("click", () => dialog.close());

    setDetailRow(details, "employerBranchesFieldName", branch.name);
    setDetailRow(details, "employerBranchesFieldCode", branch.code);
    setDetailRow(details, "employerBranchesFieldCountry", branch.country);
    setDetailRow(details, "employerBranchesFieldCity", branch.city);
    setDetailRow(details, "employerBranchesFieldAddress", branch.address);
    setDetailRow(
      details,
      "employerBranchesFieldPhone",
      branch.contactPhone || translate("employerBranchesNotProvided")
    );
    setDetailRow(
      details,
      "employerBranchesFieldEmail",
      branch.contactEmail || translate("employerBranchesNotProvided")
    );
    setDetailRow(details, "employerBranchesFieldStatus", createStatusBadge(branch.status));
    setDetailRow(details, "employerBranchesCreatedDate", formatDate(branch.createdAt));
    actions.appendChild(close);
    dialog.replaceChildren(heading, details, actions);
  }

  async function openDetails(root, mockId) {
    try {
      const branch = await window.HREmployerBranchesService.getBranch(mockId);
      if (!branch || root !== activeRoot) throw new Error("The Employer branch could not be found.");
      selectedBranch = branch;
      const dialog = root.querySelector("[data-branch-details]");
      renderDetails(dialog, branch);
      dialog.showModal();
    } catch (error) {
      console.error("Could not open Employer branch details.", error);
      showActionError(error);
    }
  }

  function createBranchForm(dialog, state) {
    const heading = document.createElement("h2");
    const form = document.createElement("form");
    const fields = document.createElement("div");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const save = document.createElement("button");
    const isEditing = state.mode === "edit";

    heading.id = "employer-branch-form-heading";
    heading.textContent = translate(isEditing
      ? "employerBranchesFormEditTitle"
      : "employerBranchesFormAddTitle");
    form.className = "employer-branch-form";
    form.noValidate = true;
    form.setAttribute("aria-labelledby", heading.id);
    fields.className = "employer-form-grid";

    const controls = fieldDefinitions.map((field) => {
      const reason = state.errors[field.name];
      const errorKey = field.errorKeys[reason];
      const wrapper = window.HRFormFields.create({
        id: "employerBranch" + field.name.charAt(0).toUpperCase() + field.name.slice(1),
        name: field.name,
        type: field.type,
        rows: field.rows,
        label: translate(field.labelKey),
        placeholder: translate(field.placeholderKey),
        value: state.values[field.name],
        required: Boolean(field.required),
        error: errorKey ? translate(errorKey) : ""
      });
      const control = wrapper.querySelector(".form-field__control");
      control.dataset.branchField = "";
      if (field.name === "address") wrapper.classList.add("employer-form-field--wide");
      return wrapper;
    });
    const statusField = window.HRFormFields.create({
      id: "employerBranchStatus",
      name: "status",
      type: "select",
      label: translate("employerBranchesFieldStatus"),
      value: state.values.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      })),
      error: state.errors.status ? translate("employerBranchesInvalidStatus") : ""
    });
    statusField.querySelector(".form-field__control").dataset.branchField = "";
    controls.push(statusField);
    fields.replaceChildren(...controls);

    actions.className = "ui-dialog__actions";
    cancel.type = "button";
    cancel.className = "ui-button ui-button--secondary";
    cancel.textContent = translate("cancelLabel");
    cancel.addEventListener("click", () => dialog.close());
    save.type = "submit";
    save.className = "ui-button ui-button--primary";
    save.textContent = translate("employerFormSave");
    actions.append(cancel, save);
    form.append(fields, actions);
    form.addEventListener("input", (event) => {
      state.values = readFormValues(form);
      if (event.target.name) delete state.errors[event.target.name];
      clearFieldError(form, event.target.name);
    });
    form.addEventListener("change", (event) => {
      state.values = readFormValues(form);
      if (event.target.name) delete state.errors[event.target.name];
      clearFieldError(form, event.target.name);
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submitBranchForm(dialog, form);
    });
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.replaceChildren(heading, form);
  }

  function clearFieldError(form, name) {
    if (!name) return;
    const control = form.elements.namedItem(name);
    if (!control || !control.closest) return;
    const wrapper = control.closest(".form-field");
    if (!wrapper) return;
    wrapper.classList.remove("form-field--invalid");
    control.removeAttribute("aria-invalid");
    control.removeAttribute("aria-describedby");
    const error = wrapper.querySelector(".form-field__error");
    if (error) error.remove();
  }

  function readFormValues(form) {
    const data = new FormData(form);
    return {
      name: String(data.get("name") || ""),
      code: String(data.get("code") || ""),
      country: String(data.get("country") || ""),
      city: String(data.get("city") || ""),
      address: String(data.get("address") || ""),
      contactPhone: String(data.get("contactPhone") || ""),
      contactEmail: String(data.get("contactEmail") || ""),
      status: String(data.get("status") || "")
    };
  }

  function validateForm(values) {
    return window.HREmployerBranchesService.validateInput(values);
  }

  async function submitBranchForm(dialog, form) {
    if (!formState) return;
    const values = readFormValues(form);
    const validation = validateForm(values);
    formState.values = values;
    formState.errors = validation.valid ? {} : { ...validation.errors };
    if (!validation.valid) {
      createBranchForm(dialog, formState);
      return;
    }

    const save = form.querySelector('button[type="submit"]');
    save.disabled = true;
    try {
      const isEditing = formState.mode === "edit";
      if (isEditing) {
        await window.HREmployerBranchesService.updateBranch(formState.mockId, values);
      } else {
        await window.HREmployerBranchesService.createBranch(values);
      }
      dialog.close();
      window.HRFeedback.showToast(translate(isEditing
        ? "employerBranchesUpdateSuccess"
        : "employerBranchesCreateSuccess"), { type: "success" });
      formState = null;
      await loadOverview(activeRoot);
    } catch (error) {
      if (error.code === "duplicate-code") {
        formState.values = values;
        formState.errors = { code: "duplicate" };
        createBranchForm(dialog, formState);
        dialog.querySelector("#employerBranchCode").focus();
      } else {
        console.error("Could not save Employer branch presentation data.", error);
        showActionError(error);
      }
    } finally {
      if (save.isConnected) save.disabled = false;
    }
  }

  function openBranchDialog(root, state) {
    formState = state;
    const dialog = root.querySelector("[data-branch-form]");
    createBranchForm(dialog, formState);
    dialog.showModal();
    const firstField = dialog.querySelector("#employerBranchName");
    if (firstField) firstField.focus();
  }

  function openCreateForm(root) {
    openBranchDialog(root, {
      mode: "create",
      mockId: null,
      values: {
        name: "",
        code: "",
        country: "",
        city: "",
        address: "",
        contactPhone: "",
        contactEmail: "",
        status: "active"
      },
      errors: {}
    });
  }

  async function openEditForm(root, mockId) {
    try {
      const branch = await window.HREmployerBranchesService.getBranch(mockId);
      if (!branch || root !== activeRoot) throw new Error("The Employer branch could not be found.");
      openBranchDialog(root, {
        mode: "edit",
        mockId: branch.mockId,
        values: {
          name: branch.name,
          code: branch.code,
          country: branch.country,
          city: branch.city,
          address: branch.address,
          contactPhone: branch.contactPhone,
          contactEmail: branch.contactEmail,
          status: branch.status
        },
        errors: {}
      });
    } catch (error) {
      console.error("Could not open Employer branch editor.", error);
      showActionError(error);
    }
  }

  function showActionError(error) {
    const key = error.code === "duplicate-code"
      ? "employerBranchesDuplicateCode"
      : "employerBranchesActionError";
    window.HRFeedback.showToast(translate(key), { type: "error" });
  }

  function confirmStatusChange(root, branch) {
    const nextStatus = branch.status === "active" ? "inactive" : "active";
    const activate = nextStatus === "active";
    window.HRFeedback.confirm({
      title: translate(activate
        ? "employerBranchesConfirmActivateTitle"
        : "employerBranchesConfirmDeactivateTitle"),
      message: translate(activate
        ? "employerBranchesConfirmActivateText"
        : "employerBranchesConfirmDeactivateText")
        .replace("{branch}", branch.name),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate(activate
        ? "employerBranchesActivate"
        : "employerBranchesDeactivate"),
      onConfirm: async () => {
        try {
          await window.HREmployerBranchesService.setBranchStatus(branch.mockId, nextStatus);
          window.HRFeedback.showToast(translate("employerBranchesStatusSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not update Employer branch status.", error);
          showActionError(error);
        }
      }
    });
  }

  function confirmDelete(root, branch) {
    window.HRFeedback.confirm({
      title: translate("employerBranchesConfirmDeleteTitle"),
      message: translate("employerBranchesConfirmDeleteText")
        .replace("{branch}", branch.name),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate("employerBranchesDelete"),
      onConfirm: async () => {
        try {
          await window.HREmployerBranchesService.deleteBranch(branch.mockId);
          window.HRFeedback.showToast(translate("employerBranchesDeleteSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not delete Employer branch presentation data.", error);
          showActionError(error);
        }
      }
    });
  }

  function handleLanguageChange() {
    if (!activeRoot) return;
    if (viewState === "loading") {
      showLoading(activeRoot);
      return;
    }
    if (viewState === "error") {
      showError(activeRoot);
      return;
    }
    createFilterControls(activeRoot, {
      countries: filterOptions.countries,
      cities: filterOptions.cities
    });
    loadOverview(activeRoot);
    const detailsDialog = activeRoot.querySelector("[data-branch-details]");
    if (selectedBranch && detailsDialog.open) {
      renderDetails(detailsDialog, selectedBranch);
    }
    const formDialog = activeRoot.querySelector("[data-branch-form]");
    if (formState && formDialog.open) {
      createBranchForm(formDialog, formState);
    }
  }

  let filterOptions = { countries: [], cities: [] };

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", status: "", country: "", city: "" };
    selectedBranch = null;
    formState = null;
    filterOptions = { countries: [], cities: [] };
    filterOptionsSignature = null;
    viewState = "loading";
    showLoading(root);
    createFilterControls(root, filterOptions);
    root.querySelector("[data-branches-add]").addEventListener("click", () => openCreateForm(root));
    root.querySelector("[data-branch-form]").addEventListener("close", () => {
      formState = null;
    });

    if (!languageListenerBound) {
      window.addEventListener("hr:languagechange", handleLanguageChange);
      languageListenerBound = true;
    }

    await loadOverview(root);
  }

  return { mount };
})();
