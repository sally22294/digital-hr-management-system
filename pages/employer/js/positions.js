window.HREmployerPositions = (function () {
  const statusKeys = {
    active: "employerPositionsStatusActive",
    inactive: "employerPositionsStatusInactive"
  };
  const summaryDefinitions = [
    { key: "totalPositions", labelKey: "employerPositionsTotal" },
    { key: "activePositions", labelKey: "employerPositionsActive" },
    { key: "inactivePositions", labelKey: "employerPositionsInactive" },
    { key: "departmentsWithPositions", labelKey: "employerPositionsDepartmentsWithPositions" }
  ];
  let activeRoot = null;
  let filters = { search: "", status: "", departmentMockId: "" };
  let selectedPosition = null;
  let formState = null;
  let requestVersion = 0;
  let viewState = "idle";
  let languageListenerBound = false;
  let departmentOptionsSignature = null;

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
    if (Number.isNaN(date.getTime())) return translate("employerPositionsNotProvided");
    return new Intl.DateTimeFormat(currentLanguage(), { dateStyle: "medium" }).format(date);
  }

  function createStatusBadge(status) {
    if (!statusKeys[status]) {
      throw new Error("Unsupported Employer position status: " + status);
    }
    const badge = document.createElement("span");
    badge.className = "super-admin-status-chip employer-position-status employer-position-status--" + status;
    badge.textContent = translate(statusKeys[status]);
    return badge;
  }

  function renderSummary(root, summary) {
    const container = root.querySelector("[data-positions-summary]");
    const cards = summaryDefinitions.map((definition) => {
      const card = document.createElement("article");
      const heading = document.createElement("div");
      const label = document.createElement("h2");
      const value = document.createElement("p");
      const count = summary[definition.key];
      card.className = "super-admin-stat-card employer-position-summary-card";
      heading.className = "super-admin-stat-card__top";
      label.className = "super-admin-stat-card__label";
      label.textContent = translate(definition.labelKey);
      value.className = "super-admin-stat-card__value";
      value.textContent = count == null
        ? translate("employerPositionsValueUnavailable")
        : formatNumber(count);
      heading.appendChild(label);
      card.append(heading, value);
      return card;
    });
    container.replaceChildren(...cards);
  }

  function createFilterControls(root, departmentOptions) {
    departmentOptionsSignature = JSON.stringify(departmentOptions);
    const container = root.querySelector("[data-positions-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "employer-position-search",
      label: translate("employerPositionsSearchLabel"),
      placeholder: translate("employerPositionsSearchPlaceholder"),
      value: filters.search
    });
    const department = window.HRFilterBar.createStatus({
      name: "employer-position-department",
      label: translate("employerPositionsDepartmentFilterLabel"),
      placeholder: translate("employerPositionsAnyDepartment"),
      value: filters.departmentMockId,
      options: departmentOptions.map((item) => ({
        value: item.mockId,
        label: item.status === "inactive"
          ? translate("employerPositionsInactiveDepartmentOption").replace("{department}", item.name)
          : item.name
      }))
    });
    const status = window.HRFilterBar.createStatus({
      name: "employer-position-status",
      label: translate("employerPositionsStatusFilterLabel"),
      placeholder: translate("employerPositionsAnyStatus"),
      value: filters.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("employerPositionsClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", status: "", departmentMockId: "" };
      createFilterControls(root, departmentOptions);
      loadOverview(root);
    });

    [search.querySelector("input"), department.querySelector("select"), status.querySelector("select")]
      .forEach((control) => {
        control.addEventListener(control.tagName === "INPUT" ? "input" : "change", () => {
          filters = {
            search: search.querySelector("input").value,
            departmentMockId: department.querySelector("select").value,
            status: status.querySelector("select").value
          };
          loadOverview(root);
        });
      });

    container.replaceChildren(window.HRFilterBar.createLayout(
      [search, department, status, clear],
      { label: translate("employerPositionsFiltersLabel") }
    ));
  }

  function createDepartmentCell(position) {
    const cell = document.createElement("div");
    const name = document.createElement("span");
    cell.className = "employer-position-department";
    name.className = "employer-position-department__name";
    name.textContent = position.department
      ? position.department.name
      : translate(position.departmentResolution === "unavailable"
        ? "employerPositionsDepartmentDataUnavailable"
        : "employerPositionsDepartmentMissing");
    cell.appendChild(name);

    if (position.department && position.department.status === "inactive") {
      const warning = document.createElement("small");
      warning.className = "employer-position-department__warning";
      warning.textContent = translate("employerPositionsInactiveDepartmentWarning");
      cell.appendChild(warning);
    } else if (!position.department) {
      const warning = document.createElement("small");
      warning.className = "employer-position-department__warning";
      warning.textContent = translate(position.departmentResolution === "unavailable"
        ? "employerPositionsDepartmentServiceUnavailableShort"
        : "employerPositionsMissingDepartmentWarning");
      cell.appendChild(warning);
    }
    return cell;
  }

  function createTable(root, positions) {
    const table = window.HRDataTable.create({
      label: translate("employerPositionsTableLabel"),
      pageSize: 8,
      emptyTitle: translate("employerPositionsEmptyTitle"),
      emptyMessage: translate("employerPositionsEmptyText"),
      actionsLabel: translate("actionsLabel"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "title",
          label: translate("employerPositionsColumnTitle"),
          sortable: true,
          render: (position) => {
            const title = document.createElement("strong");
            title.className = "employer-positions__title";
            title.textContent = position.title;
            return title;
          }
        },
        {
          key: "code",
          label: translate("employerPositionsColumnCode"),
          sortable: true
        },
        {
          key: "department",
          label: translate("employerPositionsColumnDepartment"),
          render: (position) => createDepartmentCell(position)
        },
        {
          key: "description",
          label: translate("employerPositionsColumnDescription"),
          render: (position) => {
            const description = document.createElement("span");
            description.className = "employer-positions__description";
            description.textContent = position.description || translate("employerPositionsNotProvided");
            return description;
          }
        },
        {
          key: "status",
          label: translate("employerPositionsColumnStatus"),
          sortable: true,
          render: (position) => createStatusBadge(position.status)
        },
        {
          key: "createdAt",
          label: translate("employerPositionsColumnCreated"),
          sortable: true,
          sortValue: (position) => position.createdAt,
          render: (position) => {
            const time = document.createElement("time");
            time.dateTime = position.createdAt;
            time.textContent = formatDate(position.createdAt);
            return time;
          }
        }
      ],
      rows: positions,
      actions: (position) => [
        {
          label: translate("employerPositionsView"),
          ariaLabel: translate("employerPositionsView") + ": " + position.title,
          onClick: () => openDetails(root, position.mockId)
        },
        {
          label: translate("employerPositionsEdit"),
          ariaLabel: translate("employerPositionsEdit") + ": " + position.title,
          onClick: () => openEditForm(root, position.mockId)
        },
        {
          label: translate(position.status === "active"
            ? "employerPositionsDeactivate"
            : "employerPositionsActivate"),
          ariaLabel: translate(position.status === "active"
            ? "employerPositionsDeactivate"
            : "employerPositionsActivate") + ": " + position.title,
          onClick: () => confirmStatusChange(root, position)
        },
        {
          label: translate("employerPositionsDelete"),
          ariaLabel: translate("employerPositionsDelete") + ": " + position.title,
          onClick: () => confirmDelete(root, position)
        }
      ]
    });
    root.querySelector("[data-positions-table]").replaceChildren(table);
  }

  function renderDepartmentNotices(root, overview) {
    const container = root.querySelector("[data-positions-department-notices]");
    const notices = [];
    if (overview.departmentsUnavailable) {
      notices.push(window.HRFeedback.createAlert({
        type: "error",
        title: translate("employerPositionsDepartmentServiceErrorTitle"),
        message: translate("employerPositionsDepartmentServiceErrorText")
      }));
    } else {
      if (!overview.hasDepartments) {
        notices.push(createDepartmentAlert(
          "employerPositionsNoDepartmentsTitle",
          "employerPositionsNoDepartmentsText",
          true
        ));
      } else if (!overview.hasActiveDepartments) {
        notices.push(createDepartmentAlert(
          "employerPositionsNoActiveDepartmentsTitle",
          "employerPositionsNoActiveDepartmentsText",
          true
        ));
      }

      if (overview.missingDepartmentCount) {
        notices.push(window.HRFeedback.createAlert({
          type: "warning",
          title: translate("employerPositionsMissingDepartmentTitle"),
          message: translate("employerPositionsMissingDepartmentCount")
            .replace("{count}", formatNumber(overview.missingDepartmentCount))
        }));
      }
      if (overview.inactiveDepartmentCount) {
        notices.push(window.HRFeedback.createAlert({
          type: "warning",
          title: translate("employerPositionsInactiveDepartmentTitle"),
          message: translate("employerPositionsInactiveDepartmentCount")
            .replace("{count}", formatNumber(overview.inactiveDepartmentCount))
        }));
      }
    }
    container.replaceChildren(...notices);

    const addButton = root.querySelector("[data-positions-add]");
    addButton.disabled = overview.departmentsUnavailable || !overview.hasActiveDepartments;
  }

  function createDepartmentAlert(titleKey, messageKey, showLink) {
    const alert = window.HRFeedback.createAlert({
      type: "warning",
      title: translate(titleKey),
      message: translate(messageKey)
    });
    if (showLink) {
      const link = document.createElement("a");
      link.className = "employer-position-department-link";
      link.href = "#employer-departments";
      link.textContent = translate("employerPositionsGoToDepartments");
      alert.appendChild(link);
    }
    return alert;
  }

  function clearStatus(root) {
    root.querySelector("[data-positions-status]").replaceChildren();
  }

  function showLoading(root) {
    root.querySelector("[data-positions-status]").replaceChildren(
      window.HRFeedback.createLoadingState(translate("employerPositionsLoading"))
    );
    root.querySelector("[data-positions-count]").textContent = "";
    root.querySelector("[data-positions-summary]").replaceChildren();
    root.querySelector("[data-positions-table]").replaceChildren();
    root.querySelector("[data-positions-add]").disabled = true;
  }

  function showError(root) {
    root.querySelector("[data-positions-status]").replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerPositionsLoadErrorTitle"),
      message: translate("employerPositionsLoadErrorText")
    }));
    root.querySelector("[data-positions-count]").textContent = "";
    root.querySelector("[data-positions-summary]").replaceChildren();
    root.querySelector("[data-positions-table]").replaceChildren();
    root.querySelector("[data-positions-add]").disabled = true;
  }

  function renderCount(root, count) {
    root.querySelector("[data-positions-count]").textContent = translate(
      "employerPositionsResultCount"
    ).replace("{count}", formatNumber(count));
  }

  async function loadOverview(root) {
    const version = ++requestVersion;
    try {
      const overview = await window.HREmployerPositionsService.getPositionOverview(filters);
      if (root !== activeRoot || version !== requestVersion) return;
      currentOverview = overview;
      viewState = "ready";
      clearStatus(root);
      renderDepartmentNotices(root, overview);
      renderSummary(root, overview.summary);
      renderCount(root, overview.positions.length);
      createTable(root, overview.positions);
      if (departmentOptionsSignature !== JSON.stringify(overview.departmentFilterOptions)) {
        createFilterControls(root, overview.departmentFilterOptions);
      }
    } catch (error) {
      console.error("Could not load Employer position presentation data.", error);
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

  function createPositionDepartmentDetails(position) {
    const container = document.createElement("div");
    const name = document.createElement("span");
    name.textContent = position.department
      ? position.department.name
      : translate(position.departmentResolution === "unavailable"
        ? "employerPositionsDepartmentDataUnavailable"
        : "employerPositionsDepartmentMissing");
    container.appendChild(name);
    if (position.department && position.department.status === "inactive") {
      const warning = document.createElement("small");
      warning.className = "employer-position-department__warning";
      warning.textContent = translate("employerPositionsInactiveDepartmentWarning");
      container.appendChild(warning);
    } else if (!position.department) {
      const warning = document.createElement("small");
      warning.className = "employer-position-department__warning";
      warning.textContent = translate(position.departmentResolution === "unavailable"
        ? "employerPositionsDepartmentServiceUnavailableShort"
        : "employerPositionsMissingDepartmentWarning");
      container.appendChild(warning);
    }
    return container;
  }

  function renderDetails(dialog, position) {
    const heading = document.createElement("h2");
    const details = document.createElement("dl");
    const actions = document.createElement("div");
    const close = document.createElement("button");
    heading.id = "employer-position-detail-heading";
    heading.textContent = position.title;
    dialog.setAttribute("aria-labelledby", heading.id);
    details.className = "super-admin-company-dialog__details";
    actions.className = "ui-dialog__actions";
    close.type = "button";
    close.className = "ui-button ui-button--secondary";
    close.textContent = translate("employerPositionsClose");
    close.addEventListener("click", () => dialog.close());

    setDetailRow(details, "employerPositionsFieldTitle", position.title);
    setDetailRow(details, "employerPositionsFieldCode", position.code);
    setDetailRow(details, "employerPositionsFieldDepartment", createPositionDepartmentDetails(position));
    setDetailRow(
      details,
      "employerPositionsFieldDescription",
      position.description || translate("employerPositionsNotProvided")
    );
    setDetailRow(details, "employerPositionsFieldStatus", createStatusBadge(position.status));
    setDetailRow(details, "employerPositionsCreatedDate", formatDate(position.createdAt));
    actions.appendChild(close);
    dialog.replaceChildren(heading, details, actions);
  }

  async function openDetails(root, mockId) {
    try {
      const context = await window.HREmployerPositionsService.getPositionContext(mockId);
      if (root !== activeRoot) return;
      if (!context.position) throw new Error("The Employer position could not be found.");
      selectedPosition = context.position;
      const dialog = root.querySelector("[data-position-details]");
      renderDetails(dialog, selectedPosition);
      dialog.showModal();
    } catch (error) {
      console.error("Could not open Employer position details.", error);
      showActionError(error);
    }
  }

  function departmentErrorText(error) {
    const keyByError = {
      required: "employerPositionsRequired",
      inactive: "employerPositionsDepartmentInactiveError",
      missing: "employerPositionsDepartmentMissingError",
      service: "employerPositionsDepartmentServiceErrorText"
    };
    return translate(keyByError[error] || "employerPositionsRequired");
  }

  function addLegacyDepartmentOption(select, state) {
    if (
      state.mode !== "edit"
      || !state.values.departmentMockId
      || state.activeDepartments.some((department) => department.mockId === state.values.departmentMockId)
    ) {
      return;
    }

    const option = document.createElement("option");
    option.value = state.values.departmentMockId;
    option.disabled = true;
    const currentDepartment = state.currentDepartment;
    if (state.departmentsUnavailable) {
      option.textContent = translate("employerPositionsUnavailableDepartmentOption");
    } else if (currentDepartment && currentDepartment.status === "inactive") {
      option.textContent = translate("employerPositionsInactiveDepartmentOption")
        .replace("{department}", currentDepartment.name);
    } else {
      option.textContent = translate("employerPositionsDepartmentMissing");
    }
    const placeholder = select.querySelector('option[value=""]');
    select.insertBefore(option, placeholder ? placeholder.nextSibling : select.firstChild);
    select.value = state.values.departmentMockId;
  }

  function clearFieldError(form, name) {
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

  function createPositionForm(dialog, state) {
    const heading = document.createElement("h2");
    const form = document.createElement("form");
    const fields = document.createElement("div");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const save = document.createElement("button");
    const isEditing = state.mode === "edit";

    heading.id = "employer-position-form-heading";
    heading.textContent = translate(isEditing
      ? "employerPositionsFormEditTitle"
      : "employerPositionsFormAddTitle");
    form.className = "employer-position-form";
    form.noValidate = true;
    form.setAttribute("aria-labelledby", heading.id);
    fields.className = "employer-form-grid";
    const departmentField = window.HRFormFields.create({
      id: "employerPositionDepartment",
      name: "departmentMockId",
      type: "select",
      label: translate("employerPositionsFieldDepartment"),
      placeholder: translate("employerPositionsSelectDepartment"),
      value: state.values.departmentMockId,
      options: state.activeDepartments.map((department) => ({
        value: department.mockId,
        label: department.name
      })),
      error: state.errors.department ? departmentErrorText(state.errors.department) : ""
    });
    const departmentSelect = departmentField.querySelector("select");
    addLegacyDepartmentOption(departmentSelect, state);
    departmentSelect.disabled = state.departmentsUnavailable || !state.activeDepartments.length;
    fields.append(
      window.HRFormFields.create({
        id: "employerPositionTitle",
        name: "title",
        label: translate("employerPositionsFieldTitle"),
        placeholder: translate("employerPositionsTitlePlaceholder"),
        value: state.values.title,
        required: true,
        error: state.errors.title ? translate("employerPositionsRequired") : ""
      }),
      window.HRFormFields.create({
        id: "employerPositionCode",
        name: "code",
        label: translate("employerPositionsFieldCode"),
        placeholder: translate("employerPositionsCodePlaceholder"),
        value: state.values.code,
        required: true,
        error: state.errors.code
          ? translate(state.errors.code === "duplicate"
            ? "employerPositionsDuplicateCode"
            : "employerPositionsRequired")
          : ""
      }),
      departmentField,
      window.HRFormFields.create({
        id: "employerPositionDescription",
        name: "description",
        type: "textarea",
        rows: 3,
        label: translate("employerPositionsFieldDescription"),
        placeholder: translate("employerPositionsDescriptionPlaceholder"),
        value: state.values.description
      }),
      window.HRFormFields.create({
        id: "employerPositionStatus",
        name: "status",
        type: "select",
        label: translate("employerPositionsFieldStatus"),
        value: state.values.status,
        options: Object.keys(statusKeys).map((value) => ({
          value,
          label: translate(statusKeys[value])
        })),
        error: state.errors.status ? translate("employerPositionsInvalidStatus") : ""
      })
    );

    actions.className = "ui-dialog__actions";
    cancel.type = "button";
    cancel.className = "ui-button ui-button--secondary";
    cancel.textContent = translate("cancelLabel");
    cancel.addEventListener("click", () => dialog.close());
    save.type = "submit";
    save.className = "ui-button ui-button--primary";
    save.textContent = translate("employerFormSave");
    save.disabled = state.departmentsUnavailable
      || !state.activeDepartments.length
      || Boolean(state.errors.department);
    actions.append(cancel, save);
    form.append(fields, actions);
    form.addEventListener("input", (event) => {
      state.values = readFormValues(form);
      const field = event.target.name;
      if (state.errors[field]) {
        delete state.errors[field];
        clearFieldError(form, field);
      }
    });
    form.addEventListener("change", (event) => {
      state.values = readFormValues(form);
      if (event.target.name === "departmentMockId" && state.errors.department) {
        delete state.errors.department;
        clearFieldError(form, "departmentMockId");
      }
      save.disabled = state.departmentsUnavailable
        || !state.activeDepartments.length
        || Boolean(state.errors.department);
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submitPositionForm(dialog, form);
    });
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.replaceChildren(heading, form);
  }

  function readFormValues(form) {
    const data = new FormData(form);
    return {
      title: String(data.get("title") || ""),
      code: String(data.get("code") || ""),
      departmentMockId: String(data.get("departmentMockId") || ""),
      description: String(data.get("description") || ""),
      status: String(data.get("status") || "")
    };
  }

  function validateForm(values, state) {
    const result = window.HREmployerPositionsService.validateInput(values);
    const errors = { ...result.errors };
    if (state.departmentsUnavailable) {
      errors.department = "service";
    } else if (!errors.department) {
      const selected = state.departments.find((department) => department.mockId === values.departmentMockId);
      if (!selected) {
        errors.department = values.departmentMockId ? "missing" : "required";
      } else if (selected.status !== "active") {
        errors.department = "inactive";
      }
    }
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function positionErrorField(error) {
    if (error.code === "duplicate-code") return { field: "code", reason: "duplicate" };
    if (error.code === "department-inactive") return { field: "department", reason: "inactive" };
    if (error.code === "department-missing") return { field: "department", reason: "missing" };
    if (error.code === "department-service-unavailable") return { field: "department", reason: "service" };
    return null;
  }

  async function refreshFormDepartments(state) {
    try {
      if (state.mode === "edit") {
        const context = await window.HREmployerPositionsService.getPositionContext(state.mockId);
        if (!context.position) return;
        state.currentDepartment = context.position.department;
        state.departments = context.departments;
        state.activeDepartments = context.activeDepartments;
        state.departmentsUnavailable = context.departmentsUnavailable;
      } else {
        const overview = await window.HREmployerPositionsService.getPositionOverview();
        state.departments = overview.departments;
        state.activeDepartments = overview.activeDepartments;
        state.departmentsUnavailable = overview.departmentsUnavailable;
      }
    } catch (error) {
      state.departments = [];
      state.activeDepartments = [];
      state.departmentsUnavailable = true;
    }
  }

  async function submitPositionForm(dialog, form) {
    if (!formState) return;
    const values = readFormValues(form);
    const validation = validateForm(values, formState);
    formState.values = values;
    formState.errors = validation.valid ? {} : validation.errors;
    if (!validation.valid) {
      createPositionForm(dialog, formState);
      return;
    }

    const save = form.querySelector('button[type="submit"]');
    save.disabled = true;
    try {
      const isEditing = formState.mode === "edit";
      if (isEditing) {
        await window.HREmployerPositionsService.updatePosition(formState.mockId, values);
      } else {
        await window.HREmployerPositionsService.createPosition(values);
      }
      dialog.close();
      window.HRFeedback.showToast(translate(isEditing
        ? "employerPositionsUpdateSuccess"
        : "employerPositionsCreateSuccess"), { type: "success" });
      formState = null;
      await loadOverview(activeRoot);
    } catch (error) {
      const inlineError = positionErrorField(error);
      if (inlineError) {
        formState.values = values;
        formState.errors = { [inlineError.field]: inlineError.reason };
        await refreshFormDepartments(formState);
        if (inlineError.field === "department") {
          formState.errors.department = inlineError.reason;
        }
        createPositionForm(dialog, formState);
        const focusId = inlineError.field === "code"
          ? "employerPositionCode"
          : "employerPositionDepartment";
        const focusTarget = dialog.querySelector("#" + focusId);
        if (focusTarget && !focusTarget.disabled) focusTarget.focus();
      } else {
        console.error("Could not save Employer position presentation data.", error);
        showActionError(error);
      }
    } finally {
      if (save.isConnected) save.disabled = false;
    }
  }

  function openPositionDialog(root, state) {
    formState = state;
    const dialog = root.querySelector("[data-position-form]");
    createPositionForm(dialog, formState);
    dialog.showModal();
    const firstField = dialog.querySelector("#employerPositionTitle");
    if (firstField) firstField.focus();
  }

  async function openCreateForm(root) {
    try {
      const overview = await window.HREmployerPositionsService.getPositionOverview();
      if (root !== activeRoot) return;
      if (overview.departmentsUnavailable || !overview.hasActiveDepartments) {
        await loadOverview(root);
        return;
      }
      openPositionDialog(root, {
        mode: "create",
        mockId: null,
        values: {
          title: "",
          code: "",
          departmentMockId: "",
          description: "",
          status: "active"
        },
        departments: overview.departments,
        activeDepartments: overview.activeDepartments,
        currentDepartment: null,
        departmentsUnavailable: false,
        errors: {}
      });
    } catch (error) {
      console.error("Could not open Employer position form.", error);
      showActionError(error);
    }
  }

  async function openEditForm(root, mockId) {
    try {
      const context = await window.HREmployerPositionsService.getPositionContext(mockId);
      if (root !== activeRoot) return;
      if (!context.position) throw new Error("The Employer position could not be found.");
      const department = context.position.department;
      let departmentError = "";
      if (context.departmentsUnavailable) departmentError = "service";
      else if (!department) departmentError = "missing";
      else if (department.status !== "active") departmentError = "inactive";

      openPositionDialog(root, {
        mode: "edit",
        mockId: context.position.mockId,
        values: {
          title: context.position.title,
          code: context.position.code,
          departmentMockId: context.position.departmentMockId,
          description: context.position.description,
          status: context.position.status
        },
        departments: context.departments,
        activeDepartments: context.activeDepartments,
        currentDepartment: department,
        departmentsUnavailable: context.departmentsUnavailable,
        errors: departmentError ? { department: departmentError } : {}
      });
    } catch (error) {
      console.error("Could not open Employer position editor.", error);
      showActionError(error);
    }
  }

  function showActionError(error) {
    const key = error.code === "department-inactive"
      ? "employerPositionsDepartmentInactiveError"
      : error.code === "department-missing"
        ? "employerPositionsDepartmentMissingError"
        : error.code === "department-service-unavailable"
          ? "employerPositionsDepartmentServiceErrorText"
          : "employerPositionsActionError";
    window.HRFeedback.showToast(translate(key), { type: "error" });
  }

  function confirmStatusChange(root, position) {
    const nextStatus = position.status === "active" ? "inactive" : "active";
    const activate = nextStatus === "active";
    window.HRFeedback.confirm({
      title: translate(activate
        ? "employerPositionsConfirmActivateTitle"
        : "employerPositionsConfirmDeactivateTitle"),
      message: translate(activate
        ? "employerPositionsConfirmActivateText"
        : "employerPositionsConfirmDeactivateText")
        .replace("{position}", position.title),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate(activate
        ? "employerPositionsActivate"
        : "employerPositionsDeactivate"),
      onConfirm: async () => {
        try {
          await window.HREmployerPositionsService.setPositionStatus(position.mockId, nextStatus);
          window.HRFeedback.showToast(translate("employerPositionsStatusSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not update Employer position status.", error);
          showActionError(error);
        }
      }
    });
  }

  function confirmDelete(root, position) {
    window.HRFeedback.confirm({
      title: translate("employerPositionsConfirmDeleteTitle"),
      message: translate("employerPositionsConfirmDeleteText")
        .replace("{position}", position.title),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate("employerPositionsDelete"),
      onConfirm: async () => {
        try {
          await window.HREmployerPositionsService.deletePosition(position.mockId);
          window.HRFeedback.showToast(translate("employerPositionsDeleteSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not delete Employer position presentation data.", error);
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

    if (currentOverview) {
      createFilterControls(activeRoot, currentOverview.departmentFilterOptions);
    }
    loadOverview(activeRoot);
    const detailsDialog = activeRoot.querySelector("[data-position-details]");
    if (selectedPosition && detailsDialog.open) {
      renderDetails(detailsDialog, selectedPosition);
    }
    const formDialog = activeRoot.querySelector("[data-position-form]");
    if (formState && formDialog.open) {
      createPositionForm(formDialog, formState);
    }
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", status: "", departmentMockId: "" };
    selectedPosition = null;
    formState = null;
    currentOverview = null;
    departmentOptionsSignature = null;
    viewState = "loading";
    showLoading(root);
    root.querySelector("[data-positions-add]").addEventListener("click", () => openCreateForm(root));
    root.querySelector("[data-position-form]").addEventListener("close", () => {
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
