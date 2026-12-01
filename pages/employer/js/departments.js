window.HREmployerDepartments = (function () {
  const statusKeys = {
    active: "employerDepartmentsStatusActive",
    inactive: "employerDepartmentsStatusInactive"
  };
  const summaryDefinitions = [
    { key: "totalDepartments", labelKey: "employerDepartmentsTotal" },
    { key: "activeDepartments", labelKey: "employerDepartmentsActive" },
    { key: "inactiveDepartments", labelKey: "employerDepartmentsInactive" }
  ];
  let activeRoot = null;
  let filters = { search: "", status: "" };
  let selectedDepartment = null;
  let formState = null;
  let requestVersion = 0;
  let viewState = "idle";
  let languageListenerBound = false;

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
    if (Number.isNaN(date.getTime())) return translate("employerDepartmentsNotProvided");
    return new Intl.DateTimeFormat(currentLanguage(), { dateStyle: "medium" }).format(date);
  }

  function createStatusBadge(status) {
    if (!statusKeys[status]) {
      throw new Error("Unsupported Employer department status: " + status);
    }
    const badge = document.createElement("span");
    badge.className = "super-admin-status-chip employer-department-status employer-department-status--" + status;
    badge.textContent = translate(statusKeys[status]);
    return badge;
  }

  function renderSummary(root, summary) {
    const container = root.querySelector("[data-departments-summary]");
    const cards = summaryDefinitions.map((definition) => {
      const card = document.createElement("article");
      const heading = document.createElement("div");
      const label = document.createElement("h2");
      const value = document.createElement("p");
      card.className = "super-admin-stat-card employer-department-summary-card";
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

  function createFilterControls(root) {
    const container = root.querySelector("[data-departments-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "employer-department-search",
      label: translate("employerDepartmentsSearchLabel"),
      placeholder: translate("employerDepartmentsSearchPlaceholder"),
      value: filters.search
    });
    const status = window.HRFilterBar.createStatus({
      name: "employer-department-status",
      label: translate("employerDepartmentsStatusLabel"),
      placeholder: translate("employerDepartmentsAnyStatus"),
      value: filters.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("employerDepartmentsClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", status: "" };
      createFilterControls(root);
      loadOverview(root);
    });

    [search.querySelector("input"), status.querySelector("select")].forEach((control) => {
      control.addEventListener(control.tagName === "INPUT" ? "input" : "change", () => {
        filters = {
          search: search.querySelector("input").value,
          status: status.querySelector("select").value
        };
        loadOverview(root);
      });
    });

    container.replaceChildren(window.HRFilterBar.createLayout(
      [search, status, clear],
      { label: translate("employerDepartmentsFiltersLabel") }
    ));
  }

  function renderCount(root, count) {
    root.querySelector("[data-departments-count]").textContent = translate(
      "employerDepartmentsResultCount"
    ).replace("{count}", formatNumber(count));
  }

  function createTable(root, departments) {
    const table = window.HRDataTable.create({
      label: translate("employerDepartmentsTableLabel"),
      pageSize: 8,
      emptyTitle: translate("employerDepartmentsEmptyTitle"),
      emptyMessage: translate("employerDepartmentsEmptyText"),
      actionsLabel: translate("actionsLabel"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "name",
          label: translate("employerDepartmentsColumnName"),
          sortable: true,
          render: (department) => {
            const name = document.createElement("strong");
            name.className = "employer-departments__name";
            name.textContent = department.name;
            return name;
          }
        },
        {
          key: "code",
          label: translate("employerDepartmentsColumnCode"),
          sortable: true
        },
        {
          key: "description",
          label: translate("employerDepartmentsColumnDescription"),
          render: (department) => {
            const description = document.createElement("span");
            description.className = "employer-departments__description";
            description.textContent = department.description || translate("employerDepartmentsNotProvided");
            return description;
          }
        },
        {
          key: "status",
          label: translate("employerDepartmentsColumnStatus"),
          sortable: true,
          render: (department) => createStatusBadge(department.status)
        },
        {
          key: "employeeCount",
          label: translate("employerDepartmentsColumnEmployees"),
          sortable: true,
          render: (department) => formatNumber(department.employeeCount)
        },
        {
          key: "createdAt",
          label: translate("employerDepartmentsColumnCreated"),
          sortable: true,
          sortValue: (department) => department.createdAt,
          render: (department) => {
            const time = document.createElement("time");
            time.dateTime = department.createdAt;
            time.textContent = formatDate(department.createdAt);
            return time;
          }
        }
      ],
      rows: departments,
      actions: (department) => [
        {
          label: translate("employerDepartmentsView"),
          ariaLabel: translate("employerDepartmentsView") + ": " + department.name,
          onClick: () => openDetails(root, department.mockId)
        },
        {
          label: translate("employerDepartmentsEdit"),
          ariaLabel: translate("employerDepartmentsEdit") + ": " + department.name,
          onClick: () => openEditForm(root, department.mockId)
        },
        {
          label: translate(department.status === "active"
            ? "employerDepartmentsDeactivate"
            : "employerDepartmentsActivate"),
          ariaLabel: translate(department.status === "active"
            ? "employerDepartmentsDeactivate"
            : "employerDepartmentsActivate") + ": " + department.name,
          onClick: () => confirmStatusChange(root, department)
        },
        {
          label: translate("employerDepartmentsDelete"),
          ariaLabel: translate("employerDepartmentsDelete") + ": " + department.name,
          onClick: () => confirmDelete(root, department)
        }
      ]
    });
    root.querySelector("[data-departments-table]").replaceChildren(table);
  }

  function clearStatus(root) {
    root.querySelector("[data-departments-status]").replaceChildren();
  }

  function showLoading(root) {
    root.querySelector("[data-departments-status]").replaceChildren(
      window.HRFeedback.createLoadingState(translate("employerDepartmentsLoading"))
    );
    root.querySelector("[data-departments-count]").textContent = "";
    root.querySelector("[data-departments-summary]").replaceChildren();
    root.querySelector("[data-departments-table]").replaceChildren();
    root.querySelector("[data-departments-add]").disabled = true;
  }

  function showError(root) {
    root.querySelector("[data-departments-status]").replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerDepartmentsLoadErrorTitle"),
      message: translate("employerDepartmentsLoadErrorText")
    }));
    root.querySelector("[data-departments-count]").textContent = "";
    root.querySelector("[data-departments-summary]").replaceChildren();
    root.querySelector("[data-departments-table]").replaceChildren();
    root.querySelector("[data-departments-add]").disabled = true;
  }

  async function loadOverview(root) {
    const version = ++requestVersion;
    try {
      const overview = await window.HREmployerDepartmentsService.getDepartmentOverview(filters);
      if (root !== activeRoot || version !== requestVersion) return;
      viewState = "ready";
      root.querySelector("[data-departments-add]").disabled = false;
      clearStatus(root);
      renderSummary(root, overview.summary);
      renderCount(root, overview.departments.length);
      createTable(root, overview.departments);
    } catch (error) {
      console.error("Could not load Employer department presentation data.", error);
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

  function renderDetails(dialog, department) {
    const heading = document.createElement("h2");
    const details = document.createElement("dl");
    const actions = document.createElement("div");
    const close = document.createElement("button");
    heading.id = "employer-department-detail-heading";
    heading.textContent = department.name;
    dialog.setAttribute("aria-labelledby", heading.id);
    details.className = "super-admin-company-dialog__details";
    actions.className = "ui-dialog__actions";
    close.type = "button";
    close.className = "ui-button ui-button--secondary";
    close.textContent = translate("employerDepartmentsClose");
    close.addEventListener("click", () => dialog.close());

    setDetailRow(details, "employerDepartmentsFieldName", department.name);
    setDetailRow(details, "employerDepartmentsFieldCode", department.code);
    setDetailRow(
      details,
      "employerDepartmentsFieldDescription",
      department.description || translate("employerDepartmentsNotProvided")
    );
    setDetailRow(details, "employerDepartmentsFieldStatus", createStatusBadge(department.status));
    setDetailRow(details, "employerDepartmentsEmployeeCount", formatNumber(department.employeeCount));
    setDetailRow(details, "employerDepartmentsCreatedDate", formatDate(department.createdAt));
    actions.appendChild(close);
    dialog.replaceChildren(heading, details, actions);
  }

  async function openDetails(root, mockId) {
    try {
      const department = await window.HREmployerDepartmentsService.getDepartment(mockId);
      if (!department || root !== activeRoot) throw new Error("The Employer department could not be found.");
      selectedDepartment = department;
      const dialog = root.querySelector("[data-department-details]");
      renderDetails(dialog, department);
      dialog.showModal();
    } catch (error) {
      console.error("Could not open Employer department details.", error);
      showActionError(error);
    }
  }

  function createDepartmentForm(dialog, state) {
    const heading = document.createElement("h2");
    const form = document.createElement("form");
    const fields = document.createElement("div");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const save = document.createElement("button");
    const isEditing = state.mode === "edit";

    heading.id = "employer-department-form-heading";
    heading.textContent = translate(isEditing
      ? "employerDepartmentsFormEditTitle"
      : "employerDepartmentsFormAddTitle");
    form.className = "employer-department-form";
    form.noValidate = true;
    form.setAttribute("aria-labelledby", heading.id);
    fields.className = "employer-form-grid";
    fields.append(
      window.HRFormFields.create({
        id: "employerDepartmentName",
        name: "name",
        label: translate("employerDepartmentsFieldName"),
        placeholder: translate("employerDepartmentsNamePlaceholder"),
        value: state.values.name,
        required: true,
        error: state.errors.name ? translate("employerDepartmentsRequired") : ""
      }),
      window.HRFormFields.create({
        id: "employerDepartmentCode",
        name: "code",
        label: translate("employerDepartmentsFieldCode"),
        placeholder: translate("employerDepartmentsCodePlaceholder"),
        value: state.values.code,
        required: true,
        error: state.errors.code
          ? translate(state.errors.code === "duplicate"
            ? "employerDepartmentsDuplicateCode"
            : "employerDepartmentsRequired")
          : ""
      }),
      window.HRFormFields.create({
        id: "employerDepartmentDescription",
        name: "description",
        type: "textarea",
        rows: 3,
        label: translate("employerDepartmentsFieldDescription"),
        placeholder: translate("employerDepartmentsDescriptionPlaceholder"),
        value: state.values.description
      }),
      window.HRFormFields.create({
        id: "employerDepartmentStatus",
        name: "status",
        type: "select",
        label: translate("employerDepartmentsFieldStatus"),
        value: state.values.status,
        options: Object.keys(statusKeys).map((value) => ({
          value,
          label: translate(statusKeys[value])
        })),
        error: state.errors.status ? translate("employerDepartmentsInvalidStatus") : ""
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
    actions.append(cancel, save);
    form.append(fields, actions);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submitDepartmentForm(dialog, form);
    });
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.replaceChildren(heading, form);
  }

  function readFormValues(form) {
    const data = new FormData(form);
    return {
      name: String(data.get("name") || ""),
      code: String(data.get("code") || ""),
      description: String(data.get("description") || ""),
      status: String(data.get("status") || "")
    };
  }

  async function submitDepartmentForm(dialog, form) {
    if (!formState) return;
    const values = readFormValues(form);
    const validation = window.HREmployerDepartmentsService.validateInput(values);
    formState.values = values;
    formState.errors = validation.valid ? {} : { ...validation.errors };
    if (!validation.valid) {
      createDepartmentForm(dialog, formState);
      return;
    }

    const save = form.querySelector('button[type="submit"]');
    save.disabled = true;
    try {
      const isEditing = formState.mode === "edit";
      if (isEditing) {
        await window.HREmployerDepartmentsService.updateDepartment(formState.mockId, values);
      } else {
        await window.HREmployerDepartmentsService.createDepartment(values);
      }
      dialog.close();
      window.HRFeedback.showToast(translate(isEditing
        ? "employerDepartmentsUpdateSuccess"
        : "employerDepartmentsCreateSuccess"), { type: "success" });
      formState = null;
      await loadOverview(activeRoot);
    } catch (error) {
      if (error.code === "duplicate-code") {
        formState.values = values;
        formState.errors = { code: "duplicate" };
        createDepartmentForm(dialog, formState);
        dialog.querySelector("#employerDepartmentCode").focus();
      } else {
        console.error("Could not save Employer department presentation data.", error);
        showActionError(error);
      }
    } finally {
      if (save.isConnected) save.disabled = false;
    }
  }

  function openCreateForm(root) {
    formState = {
      mode: "create",
      mockId: null,
      values: { name: "", code: "", description: "", status: "active" },
      errors: {}
    };
    const dialog = root.querySelector("[data-department-form]");
    createDepartmentForm(dialog, formState);
    dialog.showModal();
    dialog.querySelector("#employerDepartmentName").focus();
  }

  async function openEditForm(root, mockId) {
    try {
      const department = await window.HREmployerDepartmentsService.getDepartment(mockId);
      if (!department || root !== activeRoot) throw new Error("The Employer department could not be found.");
      formState = {
        mode: "edit",
        mockId: department.mockId,
        values: {
          name: department.name,
          code: department.code,
          description: department.description,
          status: department.status
        },
        errors: {}
      };
      const dialog = root.querySelector("[data-department-form]");
      createDepartmentForm(dialog, formState);
      dialog.showModal();
      dialog.querySelector("#employerDepartmentName").focus();
    } catch (error) {
      console.error("Could not open Employer department editor.", error);
      showActionError(error);
    }
  }

  function showActionError(error, department) {
    if (error.code === "has-employees" && department) {
      window.HRFeedback.showToast(
        translate("employerDepartmentsDeleteBlocked")
          .replace("{department}", department.name)
          .replace("{count}", formatNumber(department.employeeCount)),
        { type: "warning" }
      );
      return;
    }
    window.HRFeedback.showToast(translate("employerDepartmentsActionError"), { type: "error" });
  }

  function confirmStatusChange(root, department) {
    const nextStatus = department.status === "active" ? "inactive" : "active";
    const activate = nextStatus === "active";
    window.HRFeedback.confirm({
      title: translate(activate
        ? "employerDepartmentsConfirmActivateTitle"
        : "employerDepartmentsConfirmDeactivateTitle"),
      message: translate(activate
        ? "employerDepartmentsConfirmActivateText"
        : "employerDepartmentsConfirmDeactivateText")
        .replace("{department}", department.name),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate(activate
        ? "employerDepartmentsActivate"
        : "employerDepartmentsDeactivate"),
      onConfirm: async () => {
        try {
          await window.HREmployerDepartmentsService.setDepartmentStatus(department.mockId, nextStatus);
          window.HRFeedback.showToast(translate("employerDepartmentsStatusSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not update Employer department status.", error);
          showActionError(error, department);
        }
      }
    });
  }

  function confirmDelete(root, department) {
    if (department.employeeCount > 0) {
      showActionError({ code: "has-employees" }, department);
      return;
    }
    window.HRFeedback.confirm({
      title: translate("employerDepartmentsConfirmDeleteTitle"),
      message: translate("employerDepartmentsConfirmDeleteText")
        .replace("{department}", department.name),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate("employerDepartmentsDelete"),
      onConfirm: async () => {
        try {
          await window.HREmployerDepartmentsService.deleteDepartment(department.mockId);
          window.HRFeedback.showToast(translate("employerDepartmentsDeleteSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not delete Employer department presentation data.", error);
          showActionError(error, department);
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
    const detailsDialog = activeRoot.querySelector("[data-department-details]");
    if (selectedDepartment && detailsDialog.open) {
      renderDetails(detailsDialog, selectedDepartment);
    }
    const formDialog = activeRoot.querySelector("[data-department-form]");
    if (formState && formDialog.open) {
      createDepartmentForm(formDialog, formState);
    }
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", status: "" };
    selectedDepartment = null;
    formState = null;
    viewState = "loading";
    showLoading(root);
    createFilterControls(root);

    root.querySelector("[data-departments-add]").addEventListener("click", () => openCreateForm(root));
    root.querySelector("[data-department-form]").addEventListener("close", () => {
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
