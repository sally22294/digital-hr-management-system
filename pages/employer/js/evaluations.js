window.HREmployerEvaluations = (function () {
  const statusKeys = {
    draft: "employerEvaluationsStatusDraft",
    completed: "employerEvaluationsStatusCompleted"
  };
  const ratingKeys = {
    1: "employerEvaluationsRating1",
    2: "employerEvaluationsRating2",
    3: "employerEvaluationsRating3",
    4: "employerEvaluationsRating4",
    5: "employerEvaluationsRating5"
  };
  const criteriaDefinitions = [
    { key: "quality", labelKey: "employerEvaluationsCriteriaQuality" },
    { key: "productivity", labelKey: "employerEvaluationsCriteriaProductivity" },
    { key: "teamwork", labelKey: "employerEvaluationsCriteriaTeamwork" },
    { key: "reliability", labelKey: "employerEvaluationsCriteriaReliability" }
  ];
  const summaryDefinitions = [
    { key: "totalEvaluations", labelKey: "employerEvaluationsTotal" },
    { key: "completedEvaluations", labelKey: "employerEvaluationsCompleted" },
    { key: "draftEvaluations", labelKey: "employerEvaluationsDraft" },
    { key: "averageRating", labelKey: "employerEvaluationsAverage" }
  ];
  let activeRoot = null;
  let filters = { search: "", status: "", rating: "" };
  let currentOverview = null;
  let selectedRecord = null;
  let formState = null;
  let requestVersion = 0;
  let viewState = "idle";
  let languageListenerBound = false;

  function translate(key) {
    return window.HRLocalization ? window.HRLocalization.translate(key) : key;
  }

  function currentLanguage() {
    return document.documentElement.lang || "en";
  }

  function formatNumber(value, decimals) {
    return new Intl.NumberFormat(currentLanguage(), {
      minimumFractionDigits: decimals || 0,
      maximumFractionDigits: decimals || 0
    }).format(value);
  }

  function formatDate(value) {
    const date = new Date(value + "T12:00:00");
    return Number.isNaN(date.getTime())
      ? translate("employerEvaluationsNotProvided")
      : new Intl.DateTimeFormat(currentLanguage(), { dateStyle: "medium" }).format(date);
  }

  function formatRating(value) {
    return Number.isInteger(value) && ratingKeys[value]
      ? formatNumber(value) + " — " + translate(ratingKeys[value])
      : translate("employerEvaluationsNotRated");
  }

  function employeeById(employeeMockId) {
    return currentOverview
      ? currentOverview.employees.find((employee) => employee.mockId === employeeMockId) || null
      : null;
  }

  function employeeLabel(employeeMockId) {
    const employee = employeeById(employeeMockId);
    return employee
      ? employee.fullName + " (" + employee.employeeCode + ")"
      : translate("employerEvaluationsEmployeeUnavailable").replace("{employee}", employeeMockId);
  }

  function createStatusBadge(status) {
    if (!statusKeys[status]) throw new Error("Unsupported evaluation status: " + status);
    const badge = document.createElement("span");
    badge.className = "super-admin-status-chip employer-evaluation-status employer-evaluation-status--" + status;
    badge.textContent = translate(statusKeys[status]);
    return badge;
  }

  function renderSummary(root, summary) {
    const container = root.querySelector("[data-evaluations-summary]");
    container.replaceChildren(...summaryDefinitions.map((definition) => {
      const card = document.createElement("article");
      const label = document.createElement("h2");
      const value = document.createElement("p");
      card.className = "super-admin-stat-card employer-record-summary-card";
      label.className = "super-admin-stat-card__label";
      label.textContent = translate(definition.labelKey);
      value.className = "super-admin-stat-card__value";
      value.textContent = definition.key === "averageRating"
        ? (summary.averageRating === null
          ? translate("employerEvaluationsNotRated")
          : formatNumber(summary.averageRating, 1) + " / 5")
        : formatNumber(summary[definition.key]);
      card.append(label, value);
      return card;
    }));
  }

  function createFilterControls(root) {
    const container = root.querySelector("[data-evaluations-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "evaluations-search",
      label: translate("employerEvaluationsSearchLabel"),
      placeholder: translate("employerEvaluationsSearchPlaceholder"),
      value: filters.search
    });
    const status = window.HRFilterBar.createStatus({
      name: "evaluations-status",
      label: translate("employerEvaluationsStatusLabel"),
      placeholder: translate("employerEvaluationsAnyStatus"),
      value: filters.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      }))
    });
    const rating = window.HRFilterBar.createStatus({
      name: "evaluations-rating",
      label: translate("employerEvaluationsRatingFilterLabel"),
      placeholder: translate("employerEvaluationsAnyRating"),
      value: filters.rating,
      options: Object.keys(ratingKeys).map((value) => ({
        value,
        label: formatRating(Number(value))
      }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("employerEvaluationsClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", status: "", rating: "" };
      createFilterControls(root);
      loadOverview(root);
    });
    const searchInput = search.querySelector("input");
    const statusSelect = status.querySelector("select");
    const ratingSelect = rating.querySelector("select");
    [searchInput, statusSelect, ratingSelect].forEach((control) => {
      control.addEventListener(control === searchInput ? "input" : "change", () => {
        filters = {
          search: searchInput.value,
          status: statusSelect.value,
          rating: ratingSelect.value
        };
        loadOverview(root);
      });
    });
    container.replaceChildren(window.HRFilterBar.createLayout(
      [search, status, rating, clear],
      { label: translate("employerEvaluationsFiltersLabel") }
    ));
  }

  function renderCount(root, count) {
    root.querySelector("[data-evaluations-count]").textContent = translate(
      "employerEvaluationsResultCount"
    ).replace("{count}", formatNumber(count));
  }

  function renderWarnings(root, overview) {
    const container = root.querySelector("[data-evaluations-warnings]");
    if (!overview.unmatchedRecords.length) {
      container.replaceChildren();
      return;
    }
    container.replaceChildren(window.HRFeedback.createAlert({
      type: "warning",
      message: translate("employerEvaluationsUnmatchedRecords")
        .replace("{count}", formatNumber(overview.unmatchedRecords.length))
    }));
  }

  function renderTable(root, records) {
    const table = window.HRDataTable.create({
      label: translate("employerEvaluationsTableLabel"),
      pageSize: 8,
      emptyTitle: translate("employerEvaluationsEmptyTitle"),
      emptyMessage: translate("employerEvaluationsEmptyText"),
      actionsLabel: translate("actionsLabel"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "employeeMockId",
          label: translate("employerEvaluationsColumnEmployee"),
          sortable: true,
          sortValue: (record) => (employeeById(record.employeeMockId) || {}).fullName || record.employeeMockId,
          render: (record) => {
            const name = document.createElement("span");
            name.className = employeeById(record.employeeMockId)
              ? "employer-record-employee"
              : "employer-record-employee employer-record-employee--unavailable";
            name.textContent = employeeLabel(record.employeeMockId);
            return name;
          }
        },
        {
          key: "evaluationDate",
          label: translate("employerEvaluationsFieldDate"),
          sortable: true,
          render: (record) => {
            const time = document.createElement("time");
            time.dateTime = record.evaluationDate;
            time.textContent = formatDate(record.evaluationDate);
            return time;
          }
        },
        { key: "evaluationPeriod", label: translate("employerEvaluationsFieldPeriod"), sortable: true },
        {
          key: "overallRating",
          label: translate("employerEvaluationsFieldOverallRating"),
          sortable: true,
          render: (record) => formatRating(record.overallRating)
        },
        {
          key: "status",
          label: translate("employerEvaluationsStatusLabel"),
          sortable: true,
          render: (record) => createStatusBadge(record.status)
        }
      ],
      rows: records,
      actions: (record) => [
        {
          label: translate("employerEvaluationsView"),
          ariaLabel: translate("employerEvaluationsView") + ": " + employeeLabel(record.employeeMockId),
          onClick: () => openDetails(root, record.mockId)
        },
        {
          label: translate("employerEvaluationsEdit"),
          ariaLabel: translate("employerEvaluationsEdit") + ": " + employeeLabel(record.employeeMockId),
          onClick: () => openEditForm(root, record.mockId)
        },
        {
          label: translate("employerEvaluationsDelete"),
          ariaLabel: translate("employerEvaluationsDelete") + ": " + employeeLabel(record.employeeMockId),
          onClick: () => confirmDelete(root, record)
        }
      ]
    });
    root.querySelector("[data-evaluations-table]").replaceChildren(table);
  }

  function clearStatus(root) {
    root.querySelector("[data-evaluations-status]").replaceChildren();
  }

  function showLoading(root) {
    root.querySelector("[data-evaluations-status]").replaceChildren(
      window.HRFeedback.createLoadingState(translate("employerEvaluationsLoading"))
    );
    root.querySelector("[data-evaluations-summary]").replaceChildren();
    root.querySelector("[data-evaluations-count]").textContent = "";
    root.querySelector("[data-evaluations-table]").replaceChildren();
    root.querySelector("[data-evaluations-warnings]").replaceChildren();
    root.querySelector("[data-evaluations-add]").disabled = true;
  }

  function showError(root) {
    root.querySelector("[data-evaluations-status]").replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerEvaluationsLoadErrorTitle"),
      message: translate("employerEvaluationsLoadErrorText")
    }));
    root.querySelector("[data-evaluations-summary]").replaceChildren();
    root.querySelector("[data-evaluations-count]").textContent = "";
    root.querySelector("[data-evaluations-table]").replaceChildren();
    root.querySelector("[data-evaluations-warnings]").replaceChildren();
    root.querySelector("[data-evaluations-add]").disabled = true;
  }

  async function loadOverview(root) {
    const version = ++requestVersion;
    try {
      const overview = await window.HREmployerEvaluationsService.getEvaluationOverview(filters);
      if (root !== activeRoot || version !== requestVersion) return;
      currentOverview = overview;
      viewState = "ready";
      root.querySelector("[data-evaluations-add]").disabled = false;
      clearStatus(root);
      renderWarnings(root, overview);
      renderSummary(root, overview.summary);
      renderCount(root, overview.records.length);
      renderTable(root, overview.records);
    } catch (error) {
      console.error("Could not load Employer evaluation demo data.", error);
      if (root !== activeRoot || version !== requestVersion) return;
      viewState = "error";
      showError(root);
    }
  }

  function addDetailRow(list, labelKey, value) {
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = translate(labelKey);
    description.append(value instanceof Node ? value : document.createTextNode(value));
    list.append(term, description);
  }

  function renderDetails(dialog, record) {
    const heading = document.createElement("h2");
    const details = document.createElement("dl");
    const actions = document.createElement("div");
    const close = document.createElement("button");
    heading.id = "employer-evaluation-detail-heading";
    heading.textContent = translate("employerEvaluationsDetailsTitle");
    dialog.setAttribute("aria-labelledby", heading.id);
    details.className = "super-admin-company-dialog__details";
    actions.className = "ui-dialog__actions";
    close.type = "button";
    close.className = "ui-button ui-button--secondary";
    close.textContent = translate("employerEvaluationsClose");
    close.addEventListener("click", () => dialog.close());
    addDetailRow(details, "employerEvaluationsFieldEmployee", employeeLabel(record.employeeMockId));
    addDetailRow(details, "employerEvaluationsFieldDate", formatDate(record.evaluationDate));
    addDetailRow(details, "employerEvaluationsFieldPeriod", record.evaluationPeriod || translate("employerEvaluationsNotProvided"));
    addDetailRow(details, "employerEvaluationsFieldOverallRating", formatRating(record.overallRating));
    criteriaDefinitions.forEach((definition) => {
      addDetailRow(
        details,
        definition.labelKey,
        formatRating(record.criteria[definition.key])
      );
    });
    addDetailRow(details, "employerEvaluationsFieldStrengths", record.strengths || translate("employerEvaluationsNotProvided"));
    addDetailRow(details, "employerEvaluationsFieldImprovement", record.areasForImprovement || translate("employerEvaluationsNotProvided"));
    addDetailRow(details, "employerEvaluationsFieldManagerComments", record.managerComments || translate("employerEvaluationsNotProvided"));
    addDetailRow(details, "employerEvaluationsStatusLabel", createStatusBadge(record.status));
    actions.appendChild(close);
    dialog.replaceChildren(heading, details, actions);
  }

  async function openDetails(root, mockId) {
    try {
      const record = await window.HREmployerEvaluationsService.getEvaluation(mockId);
      if (!record || root !== activeRoot) throw new Error("The evaluation could not be found.");
      selectedRecord = record;
      const dialog = root.querySelector("[data-evaluations-details]");
      renderDetails(dialog, record);
      dialog.showModal();
    } catch (error) {
      console.error("Could not open evaluation details.", error);
      showActionError(error);
    }
  }

  function createEmployeeOptions(employees, selectedId) {
    const options = employees.map((employee) => ({
      value: employee.mockId,
      label: employee.fullName + " (" + employee.employeeCode + ")"
    }));
    if (selectedId && !employees.some((employee) => employee.mockId === selectedId)) {
      options.unshift({
        value: selectedId,
        label: translate("employerEvaluationsEmployeeUnavailable").replace("{employee}", selectedId)
      });
    }
    return options;
  }

  function createRatingOptions() {
    return Object.keys(ratingKeys).map((value) => ({
      value,
      label: formatRating(Number(value))
    }));
  }

  function createScoreField(state, name, labelKey) {
    const error = state.errors[name];
    const wrapper = window.HRFormFields.create({
      id: "employerEvaluation" + name.replace(/[^a-zA-Z0-9]/g, "_"),
      name,
      type: "select",
      label: translate(labelKey),
      placeholder: translate("employerEvaluationsSelectRating"),
      value: name === "overallRating"
        ? state.values.overallRating
        : state.values.criteria[name.replace("criteria_", "")],
      options: createRatingOptions(),
      error: error
        ? translate(error === "required"
          ? "employerEvaluationsRatingRequired"
          : "employerEvaluationsInvalidRating")
        : ""
    });
    wrapper.querySelector(".form-field__control").dataset.evaluationField = "";
    return wrapper;
  }

  function createEvaluationForm(dialog, state) {
    const heading = document.createElement("h2");
    const form = document.createElement("form");
    const fields = document.createElement("div");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const save = document.createElement("button");
    const statusField = window.HRFormFields.create({
      id: "employerEvaluationStatus",
      name: "status",
      type: "select",
      label: translate("employerEvaluationsStatusLabel"),
      value: state.values.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      })),
      error: state.errors.status ? translate("employerEvaluationsInvalidStatus") : ""
    });
    const employeeField = window.HRFormFields.create({
      id: "employerEvaluationEmployee",
      name: "employeeMockId",
      type: "select",
      label: translate("employerEvaluationsFieldEmployee"),
      placeholder: translate("employerEvaluationsSelectEmployee"),
      value: state.values.employeeMockId,
      required: true,
      options: createEmployeeOptions(currentOverview.employees, state.values.employeeMockId),
      error: state.errors.employeeMockId
        ? translate("employerEvaluationsRequired")
        : ""
    });
    const dateField = window.HRFormFields.create({
      id: "employerEvaluationDate",
      name: "evaluationDate",
      type: "date",
      label: translate("employerEvaluationsFieldDate"),
      value: state.values.evaluationDate,
      required: true,
      error: state.errors.evaluationDate
        ? translate("employerEvaluationsInvalidDate")
        : ""
    });
    const periodField = window.HRFormFields.create({
      id: "employerEvaluationPeriod",
      name: "evaluationPeriod",
      type: "text",
      label: translate("employerEvaluationsFieldPeriod"),
      placeholder: translate("employerEvaluationsPeriodPlaceholder"),
      value: state.values.evaluationPeriod
    });
    const overallField = createScoreField(state, "overallRating", "employerEvaluationsFieldOverallRating");
    const criteriaFields = criteriaDefinitions.map((definition) => createScoreField(
      state,
      "criteria_" + definition.key,
      definition.labelKey
    ));
    const textFields = [
      {
        name: "strengths",
        labelKey: "employerEvaluationsFieldStrengths",
        placeholderKey: "employerEvaluationsStrengthsPlaceholder"
      },
      {
        name: "areasForImprovement",
        labelKey: "employerEvaluationsFieldImprovement",
        placeholderKey: "employerEvaluationsImprovementPlaceholder"
      },
      {
        name: "managerComments",
        labelKey: "employerEvaluationsFieldManagerComments",
        placeholderKey: "employerEvaluationsCommentsPlaceholder"
      }
    ].map((field) => {
      const wrapper = window.HRFormFields.create({
        id: "employerEvaluation" + field.name,
        name: field.name,
        type: "textarea",
        label: translate(field.labelKey),
        placeholder: translate(field.placeholderKey),
        value: state.values[field.name]
      });
      wrapper.querySelector(".form-field__control").dataset.evaluationField = "";
      return wrapper;
    });
    const ratingHelp = document.createElement("p");
    ratingHelp.className = "employer-form-help";
    ratingHelp.textContent = translate("employerEvaluationsCompletedRatingHelp");

    heading.id = "employer-evaluation-form-heading";
    heading.textContent = translate(state.mode === "edit"
      ? "employerEvaluationsFormEditTitle"
      : "employerEvaluationsFormAddTitle");
    form.className = "employer-record-form";
    form.noValidate = true;
    form.setAttribute("aria-labelledby", heading.id);
    fields.className = "employer-form-grid";
    [employeeField, dateField, periodField, statusField, overallField, ...criteriaFields, ratingHelp, ...textFields]
      .forEach((element) => {
        const control = element.querySelector && element.querySelector(".form-field__control");
        if (control) control.dataset.evaluationField = "";
      });
    fields.append(employeeField, dateField, periodField, statusField, overallField, ...criteriaFields, ratingHelp, ...textFields);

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
      submitForm(dialog, form);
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
    const criteria = {};
    criteriaDefinitions.forEach((definition) => {
      const value = data.get("criteria_" + definition.key);
      criteria[definition.key] = value === "" || value == null ? null : Number(value);
    });
    const overall = data.get("overallRating");
    return {
      employeeMockId: String(data.get("employeeMockId") || ""),
      evaluationDate: String(data.get("evaluationDate") || ""),
      evaluationPeriod: String(data.get("evaluationPeriod") || ""),
      overallRating: overall === "" || overall == null ? null : Number(overall),
      criteria,
      strengths: String(data.get("strengths") || ""),
      areasForImprovement: String(data.get("areasForImprovement") || ""),
      managerComments: String(data.get("managerComments") || ""),
      status: String(data.get("status") || "")
    };
  }

  function validateAndRenderForm(dialog, state) {
    const validation = window.HREmployerEvaluationsService.validateInput(state.values);
    state.errors = validation.valid ? {} : { ...validation.errors };
    createEvaluationForm(dialog, state);
    return validation.valid;
  }

  async function submitForm(dialog, form) {
    if (!formState) return;
    const state = formState;
    state.values = readFormValues(form);
    if (!validateAndRenderForm(dialog, state)) return;
    const save = dialog.querySelector('button[type="submit"]');
    save.disabled = true;
    try {
      if (state.mode === "edit") {
        await window.HREmployerEvaluationsService.updateEvaluation(state.mockId, state.values);
      } else {
        await window.HREmployerEvaluationsService.createEvaluation(state.values);
      }
      dialog.close();
      window.HRFeedback.showToast(translate(state.mode === "edit"
        ? "employerEvaluationsUpdateSuccess"
        : "employerEvaluationsCreateSuccess"), { type: "success" });
      formState = null;
      await loadOverview(activeRoot);
    } catch (error) {
      console.error("Could not save Employer evaluation data.", error);
      showActionError(error);
    } finally {
      if (save.isConnected) save.disabled = false;
    }
  }

  function openForm(root, state) {
    formState = state;
    const dialog = root.querySelector("[data-evaluations-form]");
    createEvaluationForm(dialog, state);
    dialog.showModal();
    const firstField = dialog.querySelector("#employerEvaluationEmployee");
    if (firstField) firstField.focus();
  }

  function openCreateForm(root) {
    openForm(root, {
      mode: "create",
      mockId: null,
      values: {
        employeeMockId: "",
        evaluationDate: "",
        evaluationPeriod: "",
        overallRating: null,
        criteria: { quality: null, productivity: null, teamwork: null, reliability: null },
        strengths: "",
        areasForImprovement: "",
        managerComments: "",
        status: "draft"
      },
      errors: {}
    });
  }

  async function openEditForm(root, mockId) {
    try {
      const record = await window.HREmployerEvaluationsService.getEvaluation(mockId);
      if (!record || root !== activeRoot) throw new Error("The evaluation could not be found.");
      const values = { ...record, criteria: { ...record.criteria } };
      openForm(root, { mode: "edit", mockId, values, errors: {} });
    } catch (error) {
      console.error("Could not open evaluation editor.", error);
      showActionError(error);
    }
  }

  function showActionError(error) {
    const key = error.code === "employee-not-found"
      ? "employerEvaluationsEmployeeUnavailableError"
      : "employerEvaluationsActionError";
    window.HRFeedback.showToast(translate(key), { type: "error" });
  }

  function confirmDelete(root, record) {
    window.HRFeedback.confirm({
      title: translate("employerEvaluationsConfirmDeleteTitle"),
      message: translate("employerEvaluationsConfirmDeleteText")
        .replace("{employee}", employeeLabel(record.employeeMockId))
        .replace("{date}", formatDate(record.evaluationDate)),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate("employerEvaluationsDelete"),
      onConfirm: async () => {
        try {
          await window.HREmployerEvaluationsService.deleteEvaluation(record.mockId);
          window.HRFeedback.showToast(translate("employerEvaluationsDeleteSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not delete Employer evaluation.", error);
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
    createFilterControls(activeRoot);
    loadOverview(activeRoot);
    const detailsDialog = activeRoot.querySelector("[data-evaluations-details]");
    if (selectedRecord && detailsDialog.open) renderDetails(detailsDialog, selectedRecord);
    const formDialog = activeRoot.querySelector("[data-evaluations-form]");
    if (formState && formDialog.open) createEvaluationForm(formDialog, formState);
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", status: "", rating: "" };
    currentOverview = null;
    selectedRecord = null;
    formState = null;
    viewState = "loading";
    showLoading(root);
    createFilterControls(root);
    root.querySelector("[data-evaluations-add]").addEventListener("click", () => openCreateForm(root));
    root.querySelector("[data-evaluations-form]").addEventListener("close", () => {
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
