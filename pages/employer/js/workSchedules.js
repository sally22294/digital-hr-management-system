window.HREmployerWorkSchedules = (function () {
  const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const weekdayKeys = {
    sun: "employerWorkSchedulesDaySun",
    mon: "employerWorkSchedulesDayMon",
    tue: "employerWorkSchedulesDayTue",
    wed: "employerWorkSchedulesDayWed",
    thu: "employerWorkSchedulesDayThu",
    fri: "employerWorkSchedulesDayFri",
    sat: "employerWorkSchedulesDaySat"
  };
  const statusKeys = {
    active: "employerWorkSchedulesStatusActive",
    inactive: "employerWorkSchedulesStatusInactive"
  };
  const typeKeys = {
    fixed: "employerWorkSchedulesTypeFixed",
    flexible: "employerWorkSchedulesTypeFlexible",
    shift_based: "employerWorkSchedulesTypeShiftBased"
  };
  const summaryDefinitions = [
    { key: "totalSchedules", labelKey: "employerWorkSchedulesTotal" },
    { key: "activeSchedules", labelKey: "employerWorkSchedulesActive" },
    { key: "inactiveSchedules", labelKey: "employerWorkSchedulesInactive" },
    { key: "assignedEmployees", labelKey: "employerWorkSchedulesAssignedEmployees" }
  ];
  const fieldDefinitions = [
    {
      name: "scheduleName",
      type: "text",
      labelKey: "employerWorkSchedulesFieldName",
      placeholderKey: "employerWorkSchedulesNamePlaceholder",
      required: true,
      errorKeys: { required: "employerWorkSchedulesRequired" }
    },
    {
      name: "scheduleCode",
      type: "text",
      labelKey: "employerWorkSchedulesFieldCode",
      placeholderKey: "employerWorkSchedulesCodePlaceholder",
      required: true,
      errorKeys: {
        required: "employerWorkSchedulesRequired",
        duplicate: "employerWorkSchedulesDuplicateCode"
      }
    },
    {
      name: "startTime",
      type: "time",
      labelKey: "employerWorkSchedulesFieldStartTime",
      required: true,
      errorKeys: { invalid: "employerWorkSchedulesInvalidTime" }
    },
    {
      name: "endTime",
      type: "time",
      labelKey: "employerWorkSchedulesFieldEndTime",
      required: true,
      errorKeys: {
        invalid: "employerWorkSchedulesInvalidTime",
        range: "employerWorkSchedulesEndAfterStart"
      }
    },
    {
      name: "breakDurationMinutes",
      type: "number",
      labelKey: "employerWorkSchedulesFieldBreak",
      required: true,
      errorKeys: { invalid: "employerWorkSchedulesInvalidBreak" }
    },
    {
      name: "description",
      type: "textarea",
      labelKey: "employerWorkSchedulesFieldDescription",
      placeholderKey: "employerWorkSchedulesDescriptionPlaceholder",
      errorKeys: { invalid: "employerWorkSchedulesActionError" }
    }
  ];

  let activeRoot = null;
  let filters = { search: "", status: "", scheduleType: "" };
  let selectedSchedule = null;
  let formState = null;
  let currentOverview = null;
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

  function formatWorkingDays(days) {
    return (days || []).map((day) => translate(weekdayKeys[day] || "employerWorkSchedulesUnknownDay"))
      .join(", ");
  }

  function formatTimeRange(schedule) {
    return schedule.startTime + " – " + schedule.endTime;
  }

  function createStatusBadge(status) {
    if (!statusKeys[status]) {
      throw new Error("Unsupported Employer work schedule status: " + status);
    }
    const badge = document.createElement("span");
    badge.className = "super-admin-status-chip employer-work-schedule-status employer-work-schedule-status--" + status;
    badge.textContent = translate(statusKeys[status]);
    return badge;
  }

  function renderSummary(root, summary) {
    const container = root.querySelector("[data-work-schedules-summary]");
    const cards = summaryDefinitions.map((definition) => {
      const card = document.createElement("article");
      const heading = document.createElement("div");
      const label = document.createElement("h2");
      const value = document.createElement("p");
      card.className = "super-admin-stat-card employer-work-schedule-summary-card";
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
    const container = root.querySelector("[data-work-schedules-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "employer-work-schedule-search",
      label: translate("employerWorkSchedulesSearchLabel"),
      placeholder: translate("employerWorkSchedulesSearchPlaceholder"),
      value: filters.search
    });
    const status = window.HRFilterBar.createStatus({
      name: "employer-work-schedule-status",
      label: translate("employerWorkSchedulesStatusLabel"),
      placeholder: translate("employerWorkSchedulesAnyStatus"),
      value: filters.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      }))
    });
    const type = window.HRFilterBar.createStatus({
      name: "employer-work-schedule-type",
      label: translate("employerWorkSchedulesTypeLabel"),
      placeholder: translate("employerWorkSchedulesAnyType"),
      value: filters.scheduleType,
      options: Object.keys(typeKeys).map((value) => ({
        value,
        label: translate(typeKeys[value])
      }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("employerWorkSchedulesClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", status: "", scheduleType: "" };
      createFilterControls(root);
      loadOverview(root);
    });

    [search.querySelector("input"), status.querySelector("select"), type.querySelector("select")]
      .forEach((control) => {
        control.addEventListener(control.tagName === "INPUT" ? "input" : "change", () => {
          filters = {
            search: search.querySelector("input").value,
            status: status.querySelector("select").value,
            scheduleType: type.querySelector("select").value
          };
          loadOverview(root);
        });
      });

    container.replaceChildren(window.HRFilterBar.createLayout(
      [search, status, type, clear],
      { label: translate("employerWorkSchedulesFiltersLabel") }
    ));
  }

  function renderCount(root, count) {
    root.querySelector("[data-work-schedules-count]").textContent = translate(
      "employerWorkSchedulesResultCount"
    ).replace("{count}", formatNumber(count));
  }

  function openDetails(root, mockId) {
    const schedule = currentOverview && currentOverview.schedules.find((item) => item.mockId === mockId);
    if (!schedule) {
      showActionError(new Error("The work schedule could not be found."));
      return;
    }
    selectedSchedule = schedule;
    const dialog = root.querySelector("[data-work-schedule-details]");
    renderDetails(dialog, schedule);
    dialog.showModal();
  }

  function createTable(root, schedules) {
    const table = window.HRDataTable.create({
      label: translate("employerWorkSchedulesTableLabel"),
      pageSize: 8,
      emptyTitle: translate("employerWorkSchedulesEmptyTitle"),
      emptyMessage: translate("employerWorkSchedulesEmptyText"),
      actionsLabel: translate("actionsLabel"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "scheduleName",
          label: translate("employerWorkSchedulesColumnName"),
          sortable: true,
          render: (schedule) => {
            const name = document.createElement("strong");
            name.className = "employer-work-schedules__name";
            name.textContent = schedule.scheduleName;
            return name;
          }
        },
        {
          key: "scheduleCode",
          label: translate("employerWorkSchedulesColumnCode"),
          sortable: true
        },
        {
          key: "scheduleType",
          label: translate("employerWorkSchedulesColumnType"),
          sortable: true,
          render: (schedule) => translate(typeKeys[schedule.scheduleType])
        },
        {
          key: "workingDays",
          label: translate("employerWorkSchedulesColumnDays"),
          render: (schedule) => {
            const days = document.createElement("span");
            days.className = "employer-work-schedules__days";
            days.textContent = formatWorkingDays(schedule.workingDays);
            return days;
          }
        },
        {
          key: "startTime",
          label: translate("employerWorkSchedulesColumnHours"),
          sortable: true,
          render: formatTimeRange
        },
        {
          key: "breakDurationMinutes",
          label: translate("employerWorkSchedulesColumnBreak"),
          sortable: true,
          render: (schedule) => translate("employerWorkSchedulesBreakMinutes")
            .replace("{count}", formatNumber(schedule.breakDurationMinutes))
        },
        {
          key: "status",
          label: translate("employerWorkSchedulesColumnStatus"),
          sortable: true,
          render: (schedule) => createStatusBadge(schedule.status)
        }
      ],
      rows: schedules,
      actions: (schedule) => [
        {
          label: translate("employerWorkSchedulesView"),
          ariaLabel: translate("employerWorkSchedulesView") + ": " + schedule.scheduleName,
          onClick: () => openDetails(root, schedule.mockId)
        },
        {
          label: translate("employerWorkSchedulesEdit"),
          ariaLabel: translate("employerWorkSchedulesEdit") + ": " + schedule.scheduleName,
          onClick: () => openEditForm(root, schedule.mockId)
        },
        {
          label: translate(schedule.status === "active"
            ? "employerWorkSchedulesDeactivate"
            : "employerWorkSchedulesActivate"),
          ariaLabel: translate(schedule.status === "active"
            ? "employerWorkSchedulesDeactivate"
            : "employerWorkSchedulesActivate") + ": " + schedule.scheduleName,
          onClick: () => confirmStatusChange(root, schedule)
        },
        {
          label: translate("employerWorkSchedulesDelete"),
          ariaLabel: translate("employerWorkSchedulesDelete") + ": " + schedule.scheduleName,
          onClick: () => confirmDelete(root, schedule)
        }
      ]
    });
    root.querySelector("[data-work-schedules-table]").replaceChildren(table);
  }

  function assignmentScheduleName(scheduleId, schedules) {
    const schedule = schedules.find((item) => item.mockId === scheduleId);
    return schedule
      ? schedule.scheduleName + " (" + schedule.scheduleCode + ")"
      : translate("employerWorkSchedulesUnavailableSchedule");
  }

  function renderAssignments(root, overview) {
    const warning = root.querySelector("[data-work-schedules-assignment-warning]");
    if (overview.unmatchedAssignments.length) {
      const notice = window.HRFeedback.createAlert({
        type: "warning",
        message: translate("employerWorkSchedulesUnmatchedAssignments")
          .replace("{count}", formatNumber(overview.unmatchedAssignments.length))
      });
      const orphanedList = document.createElement("ul");
      orphanedList.className = "work-schedule-orphaned-assignments";
      overview.unmatchedAssignments.forEach((assignment) => {
        const item = document.createElement("li");
        const description = document.createElement("span");
        const remove = document.createElement("button");
        description.textContent = translate("employerWorkSchedulesUnmatchedAssignmentItem")
          .replace("{employee}", assignment.employeeMockId)
          .replace("{schedule}", assignmentScheduleName(
            assignment.scheduleMockId,
            overview.allSchedules
          ));
        remove.type = "button";
        remove.className = "ui-button ui-button--text";
        remove.textContent = translate("employerWorkSchedulesRemoveStaleAssignment");
        remove.addEventListener("click", () => {
          window.HRFeedback.confirm({
            title: translate("employerWorkSchedulesRemoveStaleTitle"),
            message: translate("employerWorkSchedulesRemoveStaleText")
              .replace("{employee}", assignment.employeeMockId),
            cancelLabel: translate("cancelLabel"),
            confirmLabel: translate("employerWorkSchedulesRemoveStaleAssignment"),
            onConfirm: async () => {
              try {
                await window.HREmployerWorkSchedulesService.removeUnmatchedAssignment(
                  assignment.employeeMockId
                );
                window.HRFeedback.showToast(
                  translate("employerWorkSchedulesStaleAssignmentRemoved"),
                  { type: "success" }
                );
                await loadOverview(root);
              } catch (error) {
                console.error("Could not remove unmatched Employer work schedule assignment.", error);
                showActionError(error);
              }
            }
          });
        });
        item.append(description, remove);
        orphanedList.appendChild(item);
      });
      warning.replaceChildren(notice, orphanedList);
    } else {
      warning.replaceChildren();
    }

    const assignmentByEmployee = new Map(overview.assignments.map((assignment) => [
      assignment.employeeMockId,
      assignment.scheduleMockId
    ]));
    const table = window.HRDataTable.create({
      label: translate("employerWorkSchedulesAssignmentTableLabel"),
      pageSize: 8,
      emptyTitle: translate("employerWorkSchedulesNoEmployeesTitle"),
      emptyMessage: translate("employerWorkSchedulesNoEmployeesText"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "employeeCode",
          label: translate("employerWorkSchedulesEmployeeCode"),
          sortable: true
        },
        {
          key: "fullName",
          label: translate("employerWorkSchedulesEmployeeName"),
          sortable: true,
          render: (employee) => {
            const name = document.createElement("strong");
            name.textContent = employee.fullName;
            return name;
          }
        },
        {
          key: "scheduleMockId",
          label: translate("employerWorkSchedulesAssignmentLabel"),
          render: (employee) => {
            const select = document.createElement("select");
            const currentScheduleId = assignmentByEmployee.get(employee.mockId) || "";
            select.className = "form-field__control work-schedule-assignment-select";
            const unassigned = document.createElement("option");
            unassigned.value = "";
            unassigned.textContent = translate("employerWorkSchedulesUnassigned");
            select.appendChild(unassigned);

            const availableSchedules = overview.allSchedules;
            const currentSchedule = availableSchedules.find((item) => item.mockId === currentScheduleId);
            if (currentScheduleId && !currentSchedule) {
              const missing = document.createElement("option");
              missing.value = currentScheduleId;
              missing.textContent = translate("employerWorkSchedulesUnavailableSchedule");
              select.appendChild(missing);
            }

            availableSchedules.forEach((schedule) => {
              if (schedule.status !== "active" && schedule.mockId !== currentScheduleId) return;
              const option = document.createElement("option");
              option.value = schedule.mockId;
              option.textContent = schedule.scheduleName + " (" + schedule.scheduleCode + ")"
                + (schedule.status === "inactive" ? " — " + translate("employerWorkSchedulesStatusInactive") : "");
              select.appendChild(option);
            });

            select.value = currentScheduleId;
            select.setAttribute(
              "aria-label",
              translate("employerWorkSchedulesAssignEmployee")
                .replace("{employee}", employee.fullName)
            );
            select.addEventListener("change", async () => {
              const nextScheduleId = select.value;
              if (nextScheduleId === currentScheduleId) return;
              select.disabled = true;
              try {
                await window.HREmployerWorkSchedulesService.setEmployeeSchedule(
                  employee.mockId,
                  nextScheduleId || null
                );
                window.HRFeedback.showToast(
                  translate(nextScheduleId
                    ? "employerWorkSchedulesAssignmentSaved"
                    : "employerWorkSchedulesAssignmentRemoved"),
                  { type: "success" }
                );
                await loadOverview(root);
              } catch (error) {
                console.error("Could not save Employer work schedule assignment.", error);
                showActionError(error);
                await loadOverview(root);
              }
            });
            return select;
          }
        }
      ],
      rows: overview.employees
    });
    root.querySelector("[data-work-schedule-assignments-table]").replaceChildren(table);
  }

  function clearStatus(root) {
    root.querySelector("[data-work-schedules-status]").replaceChildren();
  }

  function showLoading(root) {
    root.querySelector("[data-work-schedules-status]").replaceChildren(
      window.HRFeedback.createLoadingState(translate("employerWorkSchedulesLoading"))
    );
    root.querySelector("[data-work-schedules-count]").textContent = "";
    root.querySelector("[data-work-schedules-summary]").replaceChildren();
    root.querySelector("[data-work-schedules-table]").replaceChildren();
    root.querySelector("[data-work-schedule-assignments-table]").replaceChildren();
    root.querySelector("[data-work-schedules-add]").disabled = true;
  }

  function showError(root) {
    root.querySelector("[data-work-schedules-status]").replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerWorkSchedulesLoadErrorTitle"),
      message: translate("employerWorkSchedulesLoadErrorText")
    }));
    root.querySelector("[data-work-schedules-count]").textContent = "";
    root.querySelector("[data-work-schedules-summary]").replaceChildren();
    root.querySelector("[data-work-schedules-table]").replaceChildren();
    root.querySelector("[data-work-schedule-assignments-table]").replaceChildren();
    root.querySelector("[data-work-schedules-add]").disabled = true;
  }

  async function loadOverview(root) {
    const version = ++requestVersion;
    try {
      const overview = await window.HREmployerWorkSchedulesService.getScheduleOverview(filters);
      if (root !== activeRoot || version !== requestVersion) return;
      currentOverview = overview;
      viewState = "ready";
      root.querySelector("[data-work-schedules-add]").disabled = false;
      clearStatus(root);
      renderSummary(root, overview.summary);
      renderCount(root, overview.schedules.length);
      createTable(root, overview.schedules);
      renderAssignments(root, overview);
    } catch (error) {
      console.error("Could not load Employer work schedule demo data.", error);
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

  function renderDetails(dialog, schedule) {
    const heading = document.createElement("h2");
    const details = document.createElement("dl");
    const actions = document.createElement("div");
    const close = document.createElement("button");
    heading.id = "employer-work-schedule-detail-heading";
    heading.textContent = schedule.scheduleName;
    dialog.setAttribute("aria-labelledby", heading.id);
    details.className = "super-admin-company-dialog__details";
    actions.className = "ui-dialog__actions";
    close.type = "button";
    close.className = "ui-button ui-button--secondary";
    close.textContent = translate("employerWorkSchedulesClose");
    close.addEventListener("click", () => dialog.close());
    addDetailRow(details, "employerWorkSchedulesFieldName", schedule.scheduleName);
    addDetailRow(details, "employerWorkSchedulesFieldCode", schedule.scheduleCode);
    addDetailRow(details, "employerWorkSchedulesFieldType", translate(typeKeys[schedule.scheduleType]));
    addDetailRow(details, "employerWorkSchedulesFieldDays", formatWorkingDays(schedule.workingDays));
    addDetailRow(details, "employerWorkSchedulesFieldHours", formatTimeRange(schedule));
    addDetailRow(
      details,
      "employerWorkSchedulesFieldBreak",
      translate("employerWorkSchedulesBreakMinutes").replace(
        "{count}",
        formatNumber(schedule.breakDurationMinutes)
      )
    );
    addDetailRow(details, "employerWorkSchedulesFieldDescription", schedule.description || translate("employerWorkSchedulesNotProvided"));
    addDetailRow(details, "employerWorkSchedulesFieldStatus", createStatusBadge(schedule.status));
    actions.appendChild(close);
    dialog.replaceChildren(heading, details, actions);
  }

  function createWorkingDaysControl(state) {
    const fieldset = document.createElement("fieldset");
    const legend = document.createElement("legend");
    const options = document.createElement("div");
    const errorKey = state.errors.workingDays;
    fieldset.className = "work-schedule-days" + (errorKey ? " form-field--invalid" : "");
    legend.className = "form-field__label";
    legend.textContent = translate("employerWorkSchedulesFieldDays");
    options.className = "work-schedule-days__options";

    weekdays.forEach((day) => {
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.name = "workingDays";
      checkbox.value = day;
      checkbox.checked = state.values.workingDays.includes(day);
      checkbox.addEventListener("change", () => {
        state.values.workingDays = Array.from(
          fieldset.querySelectorAll('input[name="workingDays"]:checked')
        ).map((input) => input.value);
        delete state.errors.workingDays;
        const error = fieldset.querySelector(".form-field__error");
        if (error) error.remove();
        fieldset.classList.remove("form-field--invalid");
      });
      label.append(checkbox, document.createTextNode(translate(weekdayKeys[day])));
      options.appendChild(label);
    });

    fieldset.append(legend, options);
    if (errorKey) {
      const error = document.createElement("small");
      error.className = "form-field__error";
      error.setAttribute("role", "alert");
      error.textContent = translate(errorKey === "required"
        ? "employerWorkSchedulesRequiredDays"
        : "employerWorkSchedulesInvalidDays");
      fieldset.appendChild(error);
    }
    return fieldset;
  }

  function createScheduleForm(dialog, state) {
    const heading = document.createElement("h2");
    const form = document.createElement("form");
    const fields = document.createElement("div");
    const typeField = window.HRFormFields.create({
      id: "employerWorkScheduleType",
      name: "scheduleType",
      type: "select",
      label: translate("employerWorkSchedulesFieldType"),
      value: state.values.scheduleType,
      required: true,
      options: Object.keys(typeKeys).map((value) => ({
        value,
        label: translate(typeKeys[value])
      })),
      error: state.errors.scheduleType
        ? translate("employerWorkSchedulesInvalidType")
        : ""
    });
    const statusField = window.HRFormFields.create({
      id: "employerWorkScheduleStatus",
      name: "status",
      type: "select",
      label: translate("employerWorkSchedulesFieldStatus"),
      value: state.values.status,
      required: true,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      })),
      error: state.errors.status
        ? translate("employerWorkSchedulesInvalidStatus")
        : ""
    });
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const save = document.createElement("button");
    const isEditing = state.mode === "edit";

    heading.id = "employer-work-schedule-form-heading";
    heading.textContent = translate(isEditing
      ? "employerWorkSchedulesFormEditTitle"
      : "employerWorkSchedulesFormAddTitle");
    form.className = "work-schedule-form";
    form.noValidate = true;
    form.setAttribute("aria-labelledby", heading.id);
    fields.className = "employer-form-grid";

    const controls = fieldDefinitions.map((field) => {
      const errorKey = field.errorKeys[state.errors[field.name]];
      const wrapper = window.HRFormFields.create({
        id: "employerWorkSchedule" + field.name.charAt(0).toUpperCase() + field.name.slice(1),
        name: field.name,
        type: field.type,
        label: translate(field.labelKey),
        placeholder: field.placeholderKey ? translate(field.placeholderKey) : "",
        value: state.values[field.name],
        required: Boolean(field.required),
        error: errorKey ? translate(errorKey) : ""
      });
      const control = wrapper.querySelector(".form-field__control");
      control.dataset.workScheduleField = "";
      if (field.name === "breakDurationMinutes") {
        control.min = "0";
        control.step = "1";
      }
      return wrapper;
    });
    fields.append(
      controls[0],
      controls[1],
      typeField,
      createWorkingDaysControl(state),
      controls[2],
      controls[3],
      controls[4],
      controls[5],
      statusField
    );
    typeField.querySelector(".form-field__control").dataset.workScheduleField = "";
    statusField.querySelector(".form-field__control").dataset.workScheduleField = "";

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
      if (event.target.name && event.target.name !== "workingDays") {
        delete state.errors[event.target.name];
        clearFieldError(form, event.target.name);
      }
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submitScheduleForm(dialog, form);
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
    const breakDuration = data.get("breakDurationMinutes");
    return {
      scheduleName: String(data.get("scheduleName") || ""),
      scheduleCode: String(data.get("scheduleCode") || ""),
      scheduleType: String(data.get("scheduleType") || ""),
      workingDays: data.getAll("workingDays").map(String),
      startTime: String(data.get("startTime") || ""),
      endTime: String(data.get("endTime") || ""),
      breakDurationMinutes: breakDuration === null || breakDuration === ""
        ? Number.NaN
        : Number(breakDuration),
      description: String(data.get("description") || ""),
      status: String(data.get("status") || "")
    };
  }

  function validateAndRenderForm(dialog, state) {
    const validation = window.HREmployerWorkSchedulesService.validateInput(state.values);
    state.errors = validation.valid ? {} : { ...validation.errors };
    createScheduleForm(dialog, state);
    return validation.valid;
  }

  async function submitScheduleForm(dialog, form) {
    if (!formState) return;
    const state = formState;
    state.values = readFormValues(form);
    if (!validateAndRenderForm(dialog, state)) return;

    const save = dialog.querySelector('button[type="submit"]');
    save.disabled = true;
    try {
      if (state.mode === "edit") {
        await window.HREmployerWorkSchedulesService.updateSchedule(state.mockId, state.values);
      } else {
        await window.HREmployerWorkSchedulesService.createSchedule(state.values);
      }
      dialog.close();
      window.HRFeedback.showToast(translate(state.mode === "edit"
        ? "employerWorkSchedulesUpdateSuccess"
        : "employerWorkSchedulesCreateSuccess"), { type: "success" });
      formState = null;
      await loadOverview(activeRoot);
    } catch (error) {
      if (error.code === "duplicate-code") {
        state.errors = { scheduleCode: "duplicate" };
        createScheduleForm(dialog, state);
        dialog.querySelector("#employerWorkScheduleScheduleCode").focus();
      } else {
        console.error("Could not save Employer work schedule data.", error);
        showActionError(error);
      }
    } finally {
      if (save.isConnected) save.disabled = false;
    }
  }

  function openScheduleDialog(root, state) {
    formState = state;
    const dialog = root.querySelector("[data-work-schedule-form]");
    createScheduleForm(dialog, formState);
    dialog.showModal();
    const firstField = dialog.querySelector("#employerWorkScheduleScheduleName");
    if (firstField) firstField.focus();
  }

  function openCreateForm(root) {
    openScheduleDialog(root, {
      mode: "create",
      mockId: null,
      values: {
        scheduleName: "",
        scheduleCode: "",
        scheduleType: "fixed",
        workingDays: ["mon", "tue", "wed", "thu", "fri"],
        startTime: "09:00",
        endTime: "17:00",
        breakDurationMinutes: 60,
        description: "",
        status: "active"
      },
      errors: {}
    });
  }

  async function openEditForm(root, mockId) {
    try {
      const schedule = await window.HREmployerWorkSchedulesService.getSchedule(mockId);
      if (!schedule || root !== activeRoot) throw new Error("The work schedule could not be found.");
      openScheduleDialog(root, {
        mode: "edit",
        mockId: schedule.mockId,
        values: {
          scheduleName: schedule.scheduleName,
          scheduleCode: schedule.scheduleCode,
          scheduleType: schedule.scheduleType,
          workingDays: schedule.workingDays.slice(),
          startTime: schedule.startTime,
          endTime: schedule.endTime,
          breakDurationMinutes: schedule.breakDurationMinutes,
          description: schedule.description,
          status: schedule.status
        },
        errors: {}
      });
    } catch (error) {
      console.error("Could not open Employer work schedule editor.", error);
      showActionError(error);
    }
  }

  function showActionError(error) {
    let key = "employerWorkSchedulesActionError";
    if (error.code === "duplicate-code") key = "employerWorkSchedulesDuplicateCode";
    else if (error.code === "assigned-employees") key = "employerWorkSchedulesDeleteAssigned";
    else if (error.code === "inactive-schedule") key = "employerWorkSchedulesAssignActiveOnly";
    else if (error.code === "employee-not-found") key = "employerWorkSchedulesEmployeeUnavailable";
    window.HRFeedback.showToast(translate(key), { type: "error" });
  }

  function confirmStatusChange(root, schedule) {
    const nextStatus = schedule.status === "active" ? "inactive" : "active";
    const titleKey = nextStatus === "active"
      ? "employerWorkSchedulesConfirmActivateTitle"
      : "employerWorkSchedulesConfirmDeactivateTitle";
    const messageKey = nextStatus === "active"
      ? "employerWorkSchedulesConfirmActivateText"
      : "employerWorkSchedulesConfirmDeactivateText";
    window.HRFeedback.confirm({
      title: translate(titleKey),
      message: translate(messageKey).replace("{schedule}", schedule.scheduleName),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate(nextStatus === "active"
        ? "employerWorkSchedulesActivate"
        : "employerWorkSchedulesDeactivate"),
      onConfirm: async () => {
        try {
          await window.HREmployerWorkSchedulesService.setScheduleStatus(schedule.mockId, nextStatus);
          window.HRFeedback.showToast(translate("employerWorkSchedulesStatusSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not change Employer work schedule status.", error);
          showActionError(error);
        }
      }
    });
  }

  function confirmDelete(root, schedule) {
    if (currentOverview.assignments.some((assignment) => assignment.scheduleMockId === schedule.mockId)) {
      showActionError({ code: "assigned-employees" });
      return;
    }
    window.HRFeedback.confirm({
      title: translate("employerWorkSchedulesConfirmDeleteTitle"),
      message: translate("employerWorkSchedulesConfirmDeleteText")
        .replace("{schedule}", schedule.scheduleName),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate("employerWorkSchedulesDelete"),
      onConfirm: async () => {
        try {
          await window.HREmployerWorkSchedulesService.deleteSchedule(schedule.mockId);
          window.HRFeedback.showToast(translate("employerWorkSchedulesDeleteSuccess"), { type: "success" });
          await loadOverview(root);
        } catch (error) {
          console.error("Could not delete Employer work schedule.", error);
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
    const detailsDialog = activeRoot.querySelector("[data-work-schedule-details]");
    if (selectedSchedule && detailsDialog.open) renderDetails(detailsDialog, selectedSchedule);
    const formDialog = activeRoot.querySelector("[data-work-schedule-form]");
    if (formState && formDialog.open) createScheduleForm(formDialog, formState);
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", status: "", scheduleType: "" };
    selectedSchedule = null;
    formState = null;
    currentOverview = null;
    viewState = "loading";
    showLoading(root);
    createFilterControls(root);
    root.querySelector("[data-work-schedules-add]").addEventListener("click", () => openCreateForm(root));
    root.querySelector("[data-work-schedule-form]").addEventListener("close", () => {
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
