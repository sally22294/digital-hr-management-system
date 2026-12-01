window.HREmployerEmployees = (function () {
  const statusKeys = {
    active: "employerEmployeesStatusActive",
    inactive: "employerEmployeesStatusInactive"
  };
  const employmentTypeKeys = {
    full_time: "employerEmployeesTypeFullTime",
    part_time: "employerEmployeesTypePartTime",
    contract: "employerEmployeesTypeContract",
    temporary: "employerEmployeesTypeTemporary"
  };
  const summaryDefinitions = [
    { key: "totalEmployees", labelKey: "employerEmployeesTotal" },
    { key: "activeEmployees", labelKey: "employerEmployeesActive" },
    { key: "inactiveEmployees", labelKey: "employerEmployeesInactive" }
  ];
  const fieldDefinitions = [
    {
      name: "employeeCode",
      type: "text",
      labelKey: "employerEmployeesFieldCode",
      placeholderKey: "employerEmployeesCodePlaceholder",
      required: true,
      errorKeys: {
        required: "employerEmployeesRequired",
        duplicate: "employerEmployeesDuplicateCode"
      }
    },
    {
      name: "fullName",
      type: "text",
      labelKey: "employerEmployeesFieldName",
      placeholderKey: "employerEmployeesNamePlaceholder",
      required: true,
      errorKeys: { required: "employerEmployeesRequired" }
    },
    {
      name: "email",
      type: "email",
      labelKey: "employerEmployeesFieldEmail",
      placeholderKey: "employerEmployeesEmailPlaceholder",
      required: true,
      errorKeys: {
        email: "employerEmployeesInvalidEmail",
        required: "employerEmployeesInvalidEmail"
      }
    },
    {
      name: "phone",
      type: "tel",
      labelKey: "employerEmployeesFieldPhone",
      placeholderKey: "employerEmployeesPhonePlaceholder",
      errorKeys: { phone: "employerEmployeesInvalidPhone" }
    },
    {
      name: "jobTitle",
      type: "text",
      labelKey: "employerEmployeesFieldJobTitle",
      placeholderKey: "employerEmployeesJobTitlePlaceholder",
      required: true,
      errorKeys: { required: "employerEmployeesRequired" }
    },
    {
      name: "department",
      type: "text",
      labelKey: "employerEmployeesFieldDepartment",
      placeholderKey: "employerEmployeesDepartmentPlaceholder",
      required: true,
      errorKeys: { required: "employerEmployeesRequired" }
    },
    {
      name: "branch",
      type: "text",
      labelKey: "employerEmployeesFieldBranch",
      placeholderKey: "employerEmployeesBranchPlaceholder",
      required: true,
      errorKeys: { required: "employerEmployeesRequired" }
    },
    {
      name: "hireDate",
      type: "date",
      labelKey: "employerEmployeesFieldHireDate",
      required: true,
      errorKeys: { date: "employerEmployeesInvalidDate" }
    }
  ];

  let activeRoot = null;
  let filters = { search: "", employmentStatus: "", employmentType: "" };
  let selectedEmployee = null;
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
    if (Number.isNaN(date.getTime())) return translate("employerEmployeesNotProvided");
    return new Intl.DateTimeFormat(currentLanguage(), { dateStyle: "medium" }).format(date);
  }

  function createStatusBadge(status) {
    if (!statusKeys[status]) {
      throw new Error("Unsupported Employer employee status: " + status);
    }
    const badge = document.createElement("span");
    badge.className = "super-admin-status-chip employer-employee-status employer-employee-status--" + status;
    badge.textContent = translate(statusKeys[status]);
    return badge;
  }

  function renderSummary(root, summary) {
    const container = root.querySelector("[data-employees-summary]");
    const cards = summaryDefinitions.map((definition) => {
      const card = document.createElement("article");
      const heading = document.createElement("div");
      const label = document.createElement("h2");
      const value = document.createElement("p");
      card.className = "super-admin-stat-card employer-employee-summary-card";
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
    const container = root.querySelector("[data-employees-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "employer-employee-search",
      label: translate("employerEmployeesSearchLabel"),
      placeholder: translate("employerEmployeesSearchPlaceholder"),
      value: filters.search
    });
    const status = window.HRFilterBar.createStatus({
      name: "employer-employee-status",
      label: translate("employerEmployeesStatusLabel"),
      placeholder: translate("employerEmployeesAnyStatus"),
      value: filters.employmentStatus,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      }))
    });
    const employmentType = window.HRFilterBar.createStatus({
      name: "employer-employee-type",
      label: translate("employerEmployeesTypeLabel"),
      placeholder: translate("employerEmployeesAnyType"),
      value: filters.employmentType,
      options: Object.keys(employmentTypeKeys).map((value) => ({
        value,
        label: translate(employmentTypeKeys[value])
      }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("employerEmployeesClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", employmentStatus: "", employmentType: "" };
      createFilterControls(root);
      loadOverview(root);
    });

    [search.querySelector("input"), status.querySelector("select"), employmentType.querySelector("select")]
      .forEach((control) => {
        control.addEventListener(control.tagName === "INPUT" ? "input" : "change", () => {
          filters = {
            search: search.querySelector("input").value,
            employmentStatus: status.querySelector("select").value,
            employmentType: employmentType.querySelector("select").value
          };
          loadOverview(root);
        });
      });

    container.replaceChildren(window.HRFilterBar.createLayout(
      [search, status, employmentType, clear],
      { label: translate("employerEmployeesFiltersLabel") }
    ));
  }

  function renderCount(root, count) {
    root.querySelector("[data-employees-count]").textContent = translate(
      "employerEmployeesResultCount"
    ).replace("{count}", formatNumber(count));
  }

  function createTable(root, employees) {
    const table = window.HRDataTable.create({
      label: translate("employerEmployeesTableLabel"),
      pageSize: 8,
      emptyTitle: translate("employerEmployeesEmptyTitle"),
      emptyMessage: translate("employerEmployeesEmptyText"),
      actionsLabel: translate("actionsLabel"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "employeeCode",
          label: translate("employerEmployeesColumnCode"),
          sortable: true
        },
        {
          key: "fullName",
          label: translate("employerEmployeesColumnName"),
          sortable: true,
          render: (employee) => {
            const name = document.createElement("strong");
            name.className = "employer-employees__name";
            name.textContent = employee.fullName;
            return name;
          }
        },
        {
          key: "email",
          label: translate("employerEmployeesColumnEmail"),
          sortable: true
        },
        {
          key: "jobTitle",
          label: translate("employerEmployeesColumnJobTitle"),
          render: (employee) => {
            const title = document.createElement("span");
            title.className = "employer-employees__text";
            title.textContent = employee.jobTitle;
            return title;
          }
        },
        {
          key: "department",
          label: translate("employerEmployeesColumnDepartment")
        },
        {
          key: "branch",
          label: translate("employerEmployeesColumnBranch")
        },
        {
          key: "employmentType",
          label: translate("employerEmployeesColumnType"),
          sortable: true,
          render: (employee) => translate(employmentTypeKeys[employee.employmentType])
        },
        {
          key: "hireDate",
          label: translate("employerEmployeesColumnHireDate"),
          sortable: true,
          sortValue: (employee) => employee.hireDate,
          render: (employee) => {
            const time = document.createElement("time");
            time.dateTime = employee.hireDate;
            time.textContent = formatDate(employee.hireDate);
            return time;
          }
        },
        {
          key: "employmentStatus",
          label: translate("employerEmployeesColumnStatus"),
          sortable: true,
          render: (employee) => createStatusBadge(employee.employmentStatus)
        }
      ],
      rows: employees,
      actions: (employee) => [
        {
          label: translate("employerEmployeesView"),
          ariaLabel: translate("employerEmployeesView") + ": " + employee.fullName,
          onClick: () => openDetails(root, employee.mockId)
        },
        {
          label: translate("employerEmployeesEdit"),
          ariaLabel: translate("employerEmployeesEdit") + ": " + employee.fullName,
          onClick: () => openEditForm(root, employee.mockId)
        },
        {
          label: translate("employerEmployeesDelete"),
          ariaLabel: translate("employerEmployeesDelete") + ": " + employee.fullName,
          onClick: () => confirmDelete(root, employee)
        }
      ]
    });
    root.querySelector("[data-employees-table]").replaceChildren(table);
  }

  function clearStatus(root) {
    root.querySelector("[data-employees-status]").replaceChildren();
  }

  function showLoading(root) {
    root.querySelector("[data-employees-status]").replaceChildren(
      window.HRFeedback.createLoadingState(translate("employerEmployeesLoading"))
    );
    root.querySelector("[data-employees-count]").textContent = "";
    root.querySelector("[data-employees-summary]").replaceChildren();
    root.querySelector("[data-employees-table]").replaceChildren();
    root.querySelector("[data-employees-add]").disabled = true;
  }

  function showError(root) {
    root.querySelector("[data-employees-status]").replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerEmployeesLoadErrorTitle"),
      message: translate("employerEmployeesLoadErrorText")
    }));
    root.querySelector("[data-employees-count]").textContent = "";
    root.querySelector("[data-employees-summary]").replaceChildren();
    root.querySelector("[data-employees-table]").replaceChildren();
    root.querySelector("[data-employees-add]").disabled = true;
  }

  async function loadOverview(root) {
    const version = ++requestVersion;
    try {
      const overview = await window.HREmployerEmployeesService.getEmployeeOverview(filters);
      if (root !== activeRoot || version !== requestVersion) return;
      viewState = "ready";
      root.querySelector("[data-employees-add]").disabled = false;
      clearStatus(root);
      renderSummary(root, overview.summary);
      renderCount(root, overview.employees.length);
      createTable(root, overview.employees);
    } catch (error) {
      console.error("Could not load Employer employee presentation data.", error);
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

  function renderDetails(dialog, employee) {
    const heading = document.createElement("h2");
    const details = document.createElement("dl");
    const actions = document.createElement("div");
    const close = document.createElement("button");
    heading.id = "employer-employee-detail-heading";
    heading.textContent = employee.fullName;
    dialog.setAttribute("aria-labelledby", heading.id);
    details.className = "super-admin-company-dialog__details";
    actions.className = "ui-dialog__actions";
    close.type = "button";
    close.className = "ui-button ui-button--secondary";
    close.textContent = translate("employerEmployeesClose");
    close.addEventListener("click", () => dialog.close());

    setDetailRow(details, "employerEmployeesFieldCode", employee.employeeCode);
    setDetailRow(details, "employerEmployeesFieldName", employee.fullName);
    setDetailRow(details, "employerEmployeesFieldEmail", employee.email);
    setDetailRow(
      details,
      "employerEmployeesFieldPhone",
      employee.phone || translate("employerEmployeesNotProvided")
    );
    setDetailRow(details, "employerEmployeesFieldJobTitle", employee.jobTitle);
    setDetailRow(details, "employerEmployeesFieldDepartment", employee.department);
    setDetailRow(details, "employerEmployeesFieldBranch", employee.branch);
    setDetailRow(
      details,
      "employerEmployeesFieldType",
      translate(employmentTypeKeys[employee.employmentType])
    );
    setDetailRow(details, "employerEmployeesFieldHireDate", formatDate(employee.hireDate));
    setDetailRow(
      details,
      "employerEmployeesFieldStatus",
      createStatusBadge(employee.employmentStatus)
    );
    actions.appendChild(close);
    dialog.replaceChildren(heading, details, actions);
  }

  async function openDetails(root, mockId) {
    try {
      const employee = await window.HREmployerEmployeesService.getEmployee(mockId);
      if (!employee || root !== activeRoot) throw new Error("The Employer employee could not be found.");
      selectedEmployee = employee;
      const dialog = root.querySelector("[data-employee-details]");
      renderDetails(dialog, employee);
      dialog.showModal();
    } catch (error) {
      console.error("Could not open Employer employee details.", error);
      showActionError(error);
    }
  }

  function createEmployeeForm(dialog, state) {
    const heading = document.createElement("h2");
    const form = document.createElement("form");
    const fields = document.createElement("div");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const save = document.createElement("button");
    const isEditing = state.mode === "edit";

    heading.id = "employer-employee-form-heading";
    heading.textContent = translate(isEditing
      ? "employerEmployeesFormEditTitle"
      : "employerEmployeesFormAddTitle");
    form.className = "employer-employee-form";
    form.noValidate = true;
    form.setAttribute("aria-labelledby", heading.id);
    fields.className = "employer-form-grid";

    const controls = fieldDefinitions.map((field) => {
      const errorKey = field.errorKeys[state.errors[field.name]];
      const wrapper = window.HRFormFields.create({
        id: "employerEmployee" + field.name.charAt(0).toUpperCase() + field.name.slice(1),
        name: field.name,
        type: field.type,
        label: translate(field.labelKey),
        placeholder: field.placeholderKey ? translate(field.placeholderKey) : "",
        value: state.values[field.name],
        required: Boolean(field.required),
        error: errorKey ? translate(errorKey) : ""
      });
      wrapper.querySelector(".form-field__control").dataset.employeeField = "";
      return wrapper;
    });
    controls.push(window.HRFormFields.create({
      id: "employerEmployeeEmploymentType",
      name: "employmentType",
      type: "select",
      label: translate("employerEmployeesFieldType"),
      value: state.values.employmentType,
      required: true,
      options: Object.keys(employmentTypeKeys).map((value) => ({
        value,
        label: translate(employmentTypeKeys[value])
      })),
      error: state.errors.employmentType ? translate("employerEmployeesInvalidType") : ""
    }));
    controls.push(window.HRFormFields.create({
      id: "employerEmployeeEmploymentStatus",
      name: "employmentStatus",
      type: "select",
      label: translate("employerEmployeesFieldStatus"),
      value: state.values.employmentStatus,
      required: true,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      })),
      error: state.errors.employmentStatus ? translate("employerEmployeesInvalidStatus") : ""
    }));
    controls.slice(-2).forEach((wrapper) => {
      wrapper.querySelector(".form-field__control").dataset.employeeField = "";
    });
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
      submitEmployeeForm(dialog, form);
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
      employeeCode: String(data.get("employeeCode") || ""),
      fullName: String(data.get("fullName") || ""),
      email: String(data.get("email") || ""),
      phone: String(data.get("phone") || ""),
      jobTitle: String(data.get("jobTitle") || ""),
      department: String(data.get("department") || ""),
      branch: String(data.get("branch") || ""),
      employmentType: String(data.get("employmentType") || ""),
      hireDate: String(data.get("hireDate") || ""),
      employmentStatus: String(data.get("employmentStatus") || "")
    };
  }

  async function submitEmployeeForm(dialog, form) {
    if (!formState) return;
    const values = readFormValues(form);
    const validation = window.HREmployerEmployeesService.validateInput(values);
    formState.values = values;
    formState.errors = validation.valid ? {} : { ...validation.errors };
    if (!validation.valid) {
      createEmployeeForm(dialog, formState);
      return;
    }

    const save = form.querySelector('button[type="submit"]');
    save.disabled = true;
    try {
      const isEditing = formState.mode === "edit";
      if (isEditing) {
        await window.HREmployerEmployeesService.updateEmployee(formState.mockId, values);
      } else {
        await window.HREmployerEmployeesService.createEmployee(values);
      }
      dialog.close();
      window.HRFeedback.showToast(translate(isEditing
        ? "employerEmployeesUpdateSuccess"
        : "employerEmployeesCreateSuccess"), { type: "success" });
      formState = null;
      await loadOverview(activeRoot);
    } catch (error) {
      if (error.code === "duplicate-code") {
        formState.values = values;
        formState.errors = { employeeCode: "duplicate" };
        createEmployeeForm(dialog, formState);
        dialog.querySelector("#employerEmployeeEmployeeCode").focus();
      } else {
        console.error("Could not save Employer employee presentation data.", error);
        showActionError(error);
      }
    } finally {
      if (save.isConnected) save.disabled = false;
    }
  }

  function openEmployeeDialog(root, state) {
    formState = state;
    const dialog = root.querySelector("[data-employee-form]");
    createEmployeeForm(dialog, formState);
    dialog.showModal();
    const firstField = dialog.querySelector("#employerEmployeeEmployeeCode");
    if (firstField) firstField.focus();
  }

  function openCreateForm(root) {
    openEmployeeDialog(root, {
      mode: "create",
      mockId: null,
      values: {
        employeeCode: "",
        fullName: "",
        email: "",
        phone: "",
        jobTitle: "",
        department: "",
        branch: "",
        employmentType: "full_time",
        hireDate: "",
        employmentStatus: "active"
      },
      errors: {}
    });
  }

  async function openEditForm(root, mockId) {
    try {
      const employee = await window.HREmployerEmployeesService.getEmployee(mockId);
      if (!employee || root !== activeRoot) throw new Error("The Employer employee could not be found.");
      openEmployeeDialog(root, {
        mode: "edit",
        mockId: employee.mockId,
        values: {
          employeeCode: employee.employeeCode,
          fullName: employee.fullName,
          email: employee.email,
          phone: employee.phone,
          jobTitle: employee.jobTitle,
          department: employee.department,
          branch: employee.branch,
          employmentType: employee.employmentType,
          hireDate: employee.hireDate,
          employmentStatus: employee.employmentStatus
        },
        errors: {}
      });
    } catch (error) {
      console.error("Could not open Employer employee editor.", error);
      showActionError(error);
    }
  }

  function showActionError(error) {
    const key = error.code === "duplicate-code"
      ? "employerEmployeesDuplicateCode"
      : "employerEmployeesActionError";
    window.HRFeedback.showToast(translate(key), { type: "error" });
  }

  function confirmDelete(root, employee) {
    window.HRFeedback.confirm({
      title: translate("employerEmployeesConfirmDeleteTitle"),
      message: translate("employerEmployeesConfirmDeleteText")
        .replace("{employee}", employee.fullName),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate("employerEmployeesDelete"),
      onConfirm: async () => {
        try {
          await window.HREmployerEmployeesService.deleteEmployee(employee.mockId);
          window.HRFeedback.showToast(translate("employerEmployeesDeleteSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not delete Employer employee presentation data.", error);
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
    const detailsDialog = activeRoot.querySelector("[data-employee-details]");
    if (selectedEmployee && detailsDialog.open) {
      renderDetails(detailsDialog, selectedEmployee);
    }
    const formDialog = activeRoot.querySelector("[data-employee-form]");
    if (formState && formDialog.open) {
      createEmployeeForm(formDialog, formState);
    }
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", employmentStatus: "", employmentType: "" };
    selectedEmployee = null;
    formState = null;
    viewState = "loading";
    showLoading(root);
    createFilterControls(root);
    root.querySelector("[data-employees-add]").addEventListener("click", () => openCreateForm(root));
    root.querySelector("[data-employee-form]").addEventListener("close", () => {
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
