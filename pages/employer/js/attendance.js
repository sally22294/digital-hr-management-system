window.HREmployerAttendance = (function () {
  const statusKeys = {
    present: "employerAttendanceStatusPresent",
    absent: "employerAttendanceStatusAbsent",
    late: "employerAttendanceStatusLate",
    half_day: "employerAttendanceStatusHalfDay",
    on_leave: "employerAttendanceStatusOnLeave"
  };
  const summaryDefinitions = [
    { key: "totalRecords", labelKey: "employerAttendanceTotal" },
    { key: "present", labelKey: "employerAttendancePresent" },
    { key: "absent", labelKey: "employerAttendanceAbsent" },
    { key: "late", labelKey: "employerAttendanceLate" }
  ];
  let activeRoot = null;
  let filters = { search: "", fromDate: "", toDate: "", status: "" };
  let currentOverview = null;
  let schedulesOverview = null;
  let schedulesUnavailable = false;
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

  function formatNumber(value) {
    return new Intl.NumberFormat(currentLanguage()).format(value);
  }

  function formatDate(value) {
    const date = new Date(value + "T12:00:00");
    return Number.isNaN(date.getTime())
      ? translate("employerAttendanceNotProvided")
      : new Intl.DateTimeFormat(currentLanguage(), { dateStyle: "medium" }).format(date);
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
      : translate("employerAttendanceEmployeeUnavailable").replace("{employee}", employeeMockId);
  }

  function scheduleLabel(employeeMockId) {
    if (schedulesUnavailable) return translate("employerAttendanceScheduleUnavailable");
    if (!schedulesOverview) return translate("employerAttendanceNotProvided");
    const assignment = schedulesOverview.assignments.find(
      (item) => item.employeeMockId === employeeMockId
    );
    if (!assignment) return translate("employerAttendanceUnassigned");
    const schedule = schedulesOverview.allSchedules.find(
      (item) => item.mockId === assignment.scheduleMockId
    );
    return schedule
      ? schedule.scheduleName + " (" + schedule.scheduleCode + ")"
      : translate("employerAttendanceScheduleUnavailable");
  }

  function createStatusBadge(status) {
    if (!statusKeys[status]) throw new Error("Unsupported attendance status: " + status);
    const badge = document.createElement("span");
    badge.className = "super-admin-status-chip employer-attendance-status employer-attendance-status--" + status;
    badge.textContent = translate(statusKeys[status]);
    return badge;
  }

  function renderSummary(root, summary) {
    const container = root.querySelector("[data-attendance-summary]");
    container.replaceChildren(...summaryDefinitions.map((definition) => {
      const card = document.createElement("article");
      const label = document.createElement("h2");
      const value = document.createElement("p");
      card.className = "super-admin-stat-card employer-record-summary-card";
      label.className = "super-admin-stat-card__label";
      label.textContent = translate(definition.labelKey);
      value.className = "super-admin-stat-card__value";
      value.textContent = formatNumber(summary[definition.key]);
      card.append(label, value);
      return card;
    }));
  }

  function createFilterControls(root) {
    const container = root.querySelector("[data-attendance-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "attendance-search",
      label: translate("employerAttendanceSearchLabel"),
      placeholder: translate("employerAttendanceSearchPlaceholder"),
      value: filters.search
    });
    const from = window.HRFilterBar.createDate({
      name: "attendance-from-date",
      label: translate("employerAttendanceFromDate"),
      value: filters.fromDate
    });
    const to = window.HRFilterBar.createDate({
      name: "attendance-to-date",
      label: translate("employerAttendanceToDate"),
      value: filters.toDate
    });
    const status = window.HRFilterBar.createStatus({
      name: "attendance-status",
      label: translate("employerAttendanceStatusLabel"),
      placeholder: translate("employerAttendanceAnyStatus"),
      value: filters.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("employerAttendanceClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", fromDate: "", toDate: "", status: "" };
      createFilterControls(root);
      loadOverview(root);
    });
    const searchInput = search.querySelector("input");
    const fromInput = from.querySelector("input");
    const toInput = to.querySelector("input");
    const statusSelect = status.querySelector("select");
    [searchInput, fromInput, toInput, statusSelect].forEach((control) => {
      control.addEventListener(control.tagName === "INPUT" && control.type === "search" ? "input" : "change", () => {
        filters = {
          search: searchInput.value,
          fromDate: fromInput.value,
          toDate: toInput.value,
          status: statusSelect.value
        };
        loadOverview(root);
      });
    });
    container.replaceChildren(window.HRFilterBar.createLayout(
      [search, from, to, status, clear],
      { label: translate("employerAttendanceFiltersLabel") }
    ));
  }

  function renderCount(root, count) {
    root.querySelector("[data-attendance-count]").textContent = translate(
      "employerAttendanceResultCount"
    ).replace("{count}", formatNumber(count));
  }

  function renderWarnings(root, overview) {
    const container = root.querySelector("[data-attendance-warnings]");
    const alerts = [];
    if (overview.unmatchedRecords.length) {
      alerts.push(window.HRFeedback.createAlert({
        type: "warning",
        message: translate("employerAttendanceUnmatchedRecords")
          .replace("{count}", formatNumber(overview.unmatchedRecords.length))
      }));
    }
    if (schedulesUnavailable) {
      alerts.push(window.HRFeedback.createAlert({
        type: "warning",
        message: translate("employerAttendanceScheduleLoadWarning")
      }));
    }
    container.replaceChildren(...alerts);
  }

  function renderTable(root, records) {
    const table = window.HRDataTable.create({
      label: translate("employerAttendanceTableLabel"),
      pageSize: 8,
      emptyTitle: translate("employerAttendanceEmptyTitle"),
      emptyMessage: translate("employerAttendanceEmptyText"),
      actionsLabel: translate("actionsLabel"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "employeeMockId",
          label: translate("employerAttendanceColumnEmployee"),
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
          key: "attendanceDate",
          label: translate("employerAttendanceFieldDate"),
          sortable: true,
          render: (record) => {
            const time = document.createElement("time");
            time.dateTime = record.attendanceDate;
            time.textContent = formatDate(record.attendanceDate);
            return time;
          }
        },
        { key: "checkIn", label: translate("employerAttendanceFieldCheckIn"), sortable: true },
        { key: "checkOut", label: translate("employerAttendanceFieldCheckOut"), sortable: true },
        {
          key: "employeeMockId",
          label: translate("employerAttendanceAssignedSchedule"),
          render: (record) => scheduleLabel(record.employeeMockId)
        },
        {
          key: "status",
          label: translate("employerAttendanceStatusLabel"),
          sortable: true,
          render: (record) => createStatusBadge(record.status)
        }
      ],
      rows: records,
      actions: (record) => [
        {
          label: translate("employerAttendanceView"),
          ariaLabel: translate("employerAttendanceView") + ": " + employeeLabel(record.employeeMockId),
          onClick: () => openDetails(root, record.mockId)
        },
        {
          label: translate("employerAttendanceEdit"),
          ariaLabel: translate("employerAttendanceEdit") + ": " + employeeLabel(record.employeeMockId),
          onClick: () => openEditForm(root, record.mockId)
        },
        {
          label: translate("employerAttendanceDelete"),
          ariaLabel: translate("employerAttendanceDelete") + ": " + employeeLabel(record.employeeMockId),
          onClick: () => confirmDelete(root, record)
        }
      ]
    });
    root.querySelector("[data-attendance-table]").replaceChildren(table);
  }

  function clearStatus(root) {
    root.querySelector("[data-attendance-status]").replaceChildren();
  }

  function showLoading(root) {
    root.querySelector("[data-attendance-status]").replaceChildren(
      window.HRFeedback.createLoadingState(translate("employerAttendanceLoading"))
    );
    root.querySelector("[data-attendance-summary]").replaceChildren();
    root.querySelector("[data-attendance-count]").textContent = "";
    root.querySelector("[data-attendance-table]").replaceChildren();
    root.querySelector("[data-attendance-warnings]").replaceChildren();
    root.querySelector("[data-attendance-add]").disabled = true;
  }

  function showError(root) {
    root.querySelector("[data-attendance-status]").replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerAttendanceLoadErrorTitle"),
      message: translate("employerAttendanceLoadErrorText")
    }));
    root.querySelector("[data-attendance-summary]").replaceChildren();
    root.querySelector("[data-attendance-count]").textContent = "";
    root.querySelector("[data-attendance-table]").replaceChildren();
    root.querySelector("[data-attendance-warnings]").replaceChildren();
    root.querySelector("[data-attendance-add]").disabled = true;
  }

  async function loadOverview(root) {
    const version = ++requestVersion;
    try {
      const overview = await window.HREmployerAttendanceService.getAttendanceOverview(filters);
      let nextSchedules = null;
      let scheduleError = false;
      try {
        nextSchedules = await window.HREmployerWorkSchedulesService.getScheduleOverview({});
      } catch (error) {
        console.error("Could not load schedule assignments for attendance display.", error);
        scheduleError = true;
      }
      if (root !== activeRoot || version !== requestVersion) return;
      currentOverview = overview;
      schedulesOverview = nextSchedules;
      schedulesUnavailable = scheduleError;
      viewState = "ready";
      root.querySelector("[data-attendance-add]").disabled = false;
      clearStatus(root);
      renderWarnings(root, overview);
      renderSummary(root, overview.summary);
      renderCount(root, overview.records.length);
      renderTable(root, overview.records);
    } catch (error) {
      console.error("Could not load Employer attendance demo data.", error);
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
    heading.id = "employer-attendance-detail-heading";
    heading.textContent = translate("employerAttendanceDetailsTitle");
    dialog.setAttribute("aria-labelledby", heading.id);
    details.className = "super-admin-company-dialog__details";
    actions.className = "ui-dialog__actions";
    close.type = "button";
    close.className = "ui-button ui-button--secondary";
    close.textContent = translate("employerAttendanceClose");
    close.addEventListener("click", () => dialog.close());
    addDetailRow(details, "employerAttendanceFieldEmployee", employeeLabel(record.employeeMockId));
    addDetailRow(details, "employerAttendanceFieldDate", formatDate(record.attendanceDate));
    addDetailRow(details, "employerAttendanceFieldCheckIn", record.checkIn || translate("employerAttendanceNotProvided"));
    addDetailRow(details, "employerAttendanceFieldCheckOut", record.checkOut || translate("employerAttendanceNotProvided"));
    addDetailRow(details, "employerAttendanceAssignedSchedule", scheduleLabel(record.employeeMockId));
    addDetailRow(details, "employerAttendanceStatusLabel", createStatusBadge(record.status));
    addDetailRow(details, "employerAttendanceFieldNotes", record.notes || translate("employerAttendanceNotProvided"));
    actions.appendChild(close);
    dialog.replaceChildren(heading, details, actions);
  }

  async function openDetails(root, mockId) {
    try {
      const record = await window.HREmployerAttendanceService.getAttendance(mockId);
      if (!record || root !== activeRoot) throw new Error("The attendance record could not be found.");
      selectedRecord = record;
      const dialog = root.querySelector("[data-attendance-details]");
      renderDetails(dialog, record);
      dialog.showModal();
    } catch (error) {
      console.error("Could not open attendance record details.", error);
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
        label: translate("employerAttendanceEmployeeUnavailable").replace("{employee}", selectedId)
      });
    }
    return options;
  }

  function createAttendanceForm(dialog, state) {
    const heading = document.createElement("h2");
    const form = document.createElement("form");
    const fields = document.createElement("div");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const save = document.createElement("button");
    const errorKeys = {
      employeeMockId: { required: "employerAttendanceRequired" },
      attendanceDate: {
        date: "employerAttendanceInvalidDate",
        duplicate: "employerAttendanceDuplicateRecord"
      },
      checkIn: { time: "employerAttendanceInvalidTime" },
      checkOut: {
        time: "employerAttendanceInvalidTime",
        range: "employerAttendanceCheckoutAfterCheckin"
      },
      status: { invalid: "employerAttendanceInvalidStatus" },
      notes: { invalid: "employerAttendanceActionError" }
    };
    const fieldDefinitions = [
      { name: "employeeMockId", type: "select", labelKey: "employerAttendanceFieldEmployee", required: true,
        placeholderKey: "employerAttendanceSelectEmployee" },
      { name: "attendanceDate", type: "date", labelKey: "employerAttendanceFieldDate", required: true },
      { name: "checkIn", type: "time", labelKey: "employerAttendanceFieldCheckIn" },
      { name: "checkOut", type: "time", labelKey: "employerAttendanceFieldCheckOut" },
      { name: "status", type: "select", labelKey: "employerAttendanceStatusLabel", required: true },
      { name: "notes", type: "textarea", labelKey: "employerAttendanceFieldNotes",
        placeholderKey: "employerAttendanceNotesPlaceholder" }
    ];
    heading.id = "employer-attendance-form-heading";
    heading.textContent = translate(state.mode === "edit"
      ? "employerAttendanceFormEditTitle"
      : "employerAttendanceFormAddTitle");
    form.className = "employer-record-form";
    form.noValidate = true;
    form.setAttribute("aria-labelledby", heading.id);
    fields.className = "employer-form-grid";

    const controls = fieldDefinitions.map((field) => {
      const errorKey = errorKeys[field.name] && errorKeys[field.name][state.errors[field.name]];
      const options = field.name === "employeeMockId"
        ? createEmployeeOptions(currentOverview.employees, state.values.employeeMockId)
        : field.name === "status"
          ? Object.keys(statusKeys).map((value) => ({ value, label: translate(statusKeys[value]) }))
          : [];
      const wrapper = window.HRFormFields.create({
        id: "employerAttendance" + field.name.charAt(0).toUpperCase() + field.name.slice(1),
        name: field.name,
        type: field.type,
        label: translate(field.labelKey),
        placeholder: field.placeholderKey ? translate(field.placeholderKey) : "",
        value: state.values[field.name],
        required: Boolean(field.required),
        options,
        error: errorKey ? translate(errorKey) : ""
      });
      wrapper.querySelector(".form-field__control").dataset.attendanceField = "";
      return wrapper;
    });
    const note = document.createElement("p");
    note.className = "employer-form-help";
    note.textContent = translate("employerAttendanceOptionalTimesNote");
    fields.append(...controls.slice(0, 4), note, ...controls.slice(4));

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
    return {
      employeeMockId: String(data.get("employeeMockId") || ""),
      attendanceDate: String(data.get("attendanceDate") || ""),
      checkIn: String(data.get("checkIn") || ""),
      checkOut: String(data.get("checkOut") || ""),
      status: String(data.get("status") || ""),
      notes: String(data.get("notes") || "")
    };
  }

  function validateAndRenderForm(dialog, state) {
    const validation = window.HREmployerAttendanceService.validateInput(state.values);
    state.errors = validation.valid ? {} : { ...validation.errors };
    createAttendanceForm(dialog, state);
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
        await window.HREmployerAttendanceService.updateAttendance(state.mockId, state.values);
      } else {
        await window.HREmployerAttendanceService.createAttendance(state.values);
      }
      dialog.close();
      window.HRFeedback.showToast(translate(state.mode === "edit"
        ? "employerAttendanceUpdateSuccess"
        : "employerAttendanceCreateSuccess"), { type: "success" });
      formState = null;
      await loadOverview(activeRoot);
    } catch (error) {
      if (error.code === "duplicate-attendance") {
        state.errors = { attendanceDate: "duplicate" };
        createAttendanceForm(dialog, state);
      } else {
        console.error("Could not save Employer attendance data.", error);
        showActionError(error);
      }
    } finally {
      if (save.isConnected) save.disabled = false;
    }
  }

  function openForm(root, state) {
    formState = state;
    const dialog = root.querySelector("[data-attendance-form]");
    createAttendanceForm(dialog, state);
    dialog.showModal();
    const firstField = dialog.querySelector("#employerAttendanceEmployeeMockId");
    if (firstField) firstField.focus();
  }

  function openCreateForm(root) {
    openForm(root, {
      mode: "create",
      mockId: null,
      values: {
        employeeMockId: "",
        attendanceDate: "",
        checkIn: "",
        checkOut: "",
        status: "present",
        notes: ""
      },
      errors: {}
    });
  }

  async function openEditForm(root, mockId) {
    try {
      const record = await window.HREmployerAttendanceService.getAttendance(mockId);
      if (!record || root !== activeRoot) throw new Error("The attendance record could not be found.");
      openForm(root, { mode: "edit", mockId, values: { ...record }, errors: {} });
    } catch (error) {
      console.error("Could not open attendance record editor.", error);
      showActionError(error);
    }
  }

  function showActionError(error) {
    const key = error.code === "duplicate-attendance"
      ? "employerAttendanceDuplicateRecord"
      : error.code === "employee-not-found"
        ? "employerAttendanceEmployeeUnavailableError"
        : "employerAttendanceActionError";
    window.HRFeedback.showToast(translate(key), { type: "error" });
  }

  function confirmDelete(root, record) {
    window.HRFeedback.confirm({
      title: translate("employerAttendanceConfirmDeleteTitle"),
      message: translate("employerAttendanceConfirmDeleteText")
        .replace("{employee}", employeeLabel(record.employeeMockId))
        .replace("{date}", formatDate(record.attendanceDate)),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate("employerAttendanceDelete"),
      onConfirm: async () => {
        try {
          await window.HREmployerAttendanceService.deleteAttendance(record.mockId);
          window.HRFeedback.showToast(translate("employerAttendanceDeleteSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not delete Employer attendance record.", error);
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
    const detailsDialog = activeRoot.querySelector("[data-attendance-details]");
    if (selectedRecord && detailsDialog.open) renderDetails(detailsDialog, selectedRecord);
    const formDialog = activeRoot.querySelector("[data-attendance-form]");
    if (formState && formDialog.open) createAttendanceForm(formDialog, formState);
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", fromDate: "", toDate: "", status: "" };
    currentOverview = null;
    schedulesOverview = null;
    schedulesUnavailable = false;
    selectedRecord = null;
    formState = null;
    viewState = "loading";
    showLoading(root);
    createFilterControls(root);
    root.querySelector("[data-attendance-add]").addEventListener("click", () => openCreateForm(root));
    root.querySelector("[data-attendance-form]").addEventListener("close", () => {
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
