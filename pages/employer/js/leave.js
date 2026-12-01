window.HREmployerLeave = (function () {
  const statuses = ["pending", "approved", "rejected"];
  const statusKeys = {
    pending: "employerLeaveStatusPending",
    approved: "employerLeaveStatusApproved",
    rejected: "employerLeaveStatusRejected"
  };
  const types = ["annual", "sick", "unpaid", "other"];
  const typeKeys = {
    annual: "employerLeaveTypeAnnual",
    sick: "employerLeaveTypeSick",
    unpaid: "employerLeaveTypeUnpaid",
    other: "employerLeaveTypeOther"
  };
  const summaryDefs = [
    { key: "totalRequests", label: "employerLeaveTotal" },
    { key: "pending", label: "employerLeavePending" },
    { key: "approved", label: "employerLeaveApproved" },
    { key: "rejected", label: "employerLeaveRejected" }
  ];
  let root = null;
  let activeRoot = null;
  let overview = null;
  let filters = { search: "", status: "", leaveType: "", fromDate: "", toDate: "" };
  let formState = null;
  let selected = null;
  let version = 0;
  let state = "idle";
  let languageBound = false;

  function t(key) { return window.HRLocalization.translate(key); }
  function lang() { return document.documentElement.lang || "en"; }
  function number(value) { return new Intl.NumberFormat(lang()).format(value); }
  function date(value) {
    return new Intl.DateTimeFormat(lang(), { dateStyle: "medium" }).format(new Date(value + "T12:00:00"));
  }
  function employee(id) { return overview.employees.find((item) => item.mockId === id) || null; }
  function employeeName(id) {
    const item = employee(id);
    return item ? item.fullName + " (" + item.employeeCode + ")"
      : t("employerLeaveEmployeeMissing").replace("{employee}", id);
  }
  function badge(status) {
    const item = document.createElement("span");
    item.className = "super-admin-status-chip employer-leave-status employer-leave-status--" + status;
    item.textContent = t(statusKeys[status]);
    return item;
  }
  function summary() {
    const target = root.querySelector("[data-leave-summary]");
    target.replaceChildren(...summaryDefs.map((item) => {
      const card = document.createElement("article");
      const heading = document.createElement("h2");
      const value = document.createElement("p");
      card.className = "super-admin-stat-card employer-record-summary-card";
      heading.className = "super-admin-stat-card__label";
      heading.textContent = t(item.label);
      value.className = "super-admin-stat-card__value";
      value.textContent = number(overview.summary[item.key]);
      card.append(heading, value);
      return card;
    }));
  }
  function filtersUI() {
    const box = root.querySelector("[data-leave-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "leave-search", label: t("employerLeaveSearchLabel"),
      placeholder: t("employerLeaveSearchPlaceholder"), value: filters.search
    });
    const status = window.HRFilterBar.createStatus({
      name: "leave-status", label: t("employerLeaveStatusLabel"),
      placeholder: t("employerLeaveAnyStatus"), value: filters.status,
      options: statuses.map((value) => ({ value, label: t(statusKeys[value]) }))
    });
    const type = window.HRFilterBar.createStatus({
      name: "leave-type", label: t("employerLeaveTypeLabel"),
      placeholder: t("employerLeaveAnyType"), value: filters.leaveType,
      options: types.map((value) => ({ value, label: t(typeKeys[value]) }))
    });
    const from = window.HRFilterBar.createDate({ name: "leave-from", label: t("employerLeaveFromDate"), value: filters.fromDate });
    const to = window.HRFilterBar.createDate({ name: "leave-to", label: t("employerLeaveToDate"), value: filters.toDate });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = t("employerLeaveClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", status: "", leaveType: "", fromDate: "", toDate: "" };
      filtersUI();
      load();
    });
    const controls = [search.querySelector("input"), status.querySelector("select"), type.querySelector("select"),
      from.querySelector("input"), to.querySelector("input")];
    controls.forEach((control, index) => {
      control.addEventListener(index === 0 ? "input" : "change", () => {
        filters = {
          search: controls[0].value, status: controls[1].value, leaveType: controls[2].value,
          fromDate: controls[3].value, toDate: controls[4].value
        };
        load();
      });
    });
    box.replaceChildren(window.HRFilterBar.createLayout(
      [search, status, type, from, to, clear], { label: t("employerLeaveFiltersLabel") }
    ));
  }
  function details(record) {
    const dialog = root.querySelector("[data-leave-details]");
    const heading = document.createElement("h2");
    const list = document.createElement("dl");
    const actions = document.createElement("div");
    const close = document.createElement("button");
    heading.id = "employer-leave-details-heading";
    heading.textContent = t("employerLeaveDetailsTitle");
    list.className = "super-admin-company-dialog__details";
    [
      ["employerLeaveEmployee", employeeName(record.employeeMockId)],
      ["employerLeaveTypeLabel", t(typeKeys[record.leaveType])],
      ["employerLeaveStartDate", date(record.startDate)],
      ["employerLeaveEndDate", date(record.endDate)],
      ["employerLeaveNumberOfDays", number(record.numberOfDays)],
      ["employerLeaveReason", record.reason],
      ["employerLeaveRequestDate", date(record.requestDate)],
      ["employerLeaveStatusLabel", badge(record.status)],
      ["employerLeaveReviewerComments", record.reviewerComments || t("employerLeaveNotProvided")]
    ].forEach(([key, value]) => {
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = t(key);
      description.append(value instanceof Node ? value : document.createTextNode(value));
      list.append(term, description);
    });
    actions.className = "ui-dialog__actions";
    close.type = "button";
    close.className = "ui-button ui-button--secondary";
    close.textContent = t("employerLeaveClose");
    close.addEventListener("click", () => dialog.close());
    actions.appendChild(close);
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.replaceChildren(heading, list, actions);
    dialog.showModal();
  }
  function table() {
    const result = root.querySelector("[data-leave-count]");
    result.textContent = t("employerLeaveResultCount").replace("{count}", number(overview.requests.length));
    const tableElement = window.HRDataTable.create({
      label: t("employerLeaveTableLabel"), pageSize: 8,
      emptyTitle: t("employerLeaveEmptyTitle"), emptyMessage: t("employerLeaveEmptyText"),
      actionsLabel: t("actionsLabel"), previousLabel: t("previousLabel"), nextLabel: t("nextLabel"),
      pageLabel: t("pageLabel"), sortLabel: t("sortLabel"),
      columns: [
        { key: "employeeMockId", label: t("employerLeaveEmployee"), sortable: true,
          sortValue: (record) => (employee(record.employeeMockId) || {}).fullName || record.employeeMockId,
          render: (record) => employeeName(record.employeeMockId) },
        { key: "leaveType", label: t("employerLeaveTypeLabel"), sortable: true, render: (record) => t(typeKeys[record.leaveType]) },
        { key: "startDate", label: t("employerLeaveStartDate"), sortable: true, render: (record) => date(record.startDate) },
        { key: "endDate", label: t("employerLeaveEndDate"), sortable: true, render: (record) => date(record.endDate) },
        { key: "numberOfDays", label: t("employerLeaveNumberOfDays"), sortable: true, render: (record) => number(record.numberOfDays) },
        { key: "status", label: t("employerLeaveStatusLabel"), sortable: true, render: (record) => badge(record.status) }
      ],
      rows: overview.requests,
      actions: (record) => [
        { label: t("employerLeaveView"), ariaLabel: t("employerLeaveView") + ": " + employeeName(record.employeeMockId),
          onClick: () => { selected = record; details(record); } },
        ...(record.status === "pending" ? [
          { label: t("employerLeaveEdit"), ariaLabel: t("employerLeaveEdit") + ": " + employeeName(record.employeeMockId),
            onClick: () => edit(record) },
          { label: t("employerLeaveApprove"), ariaLabel: t("employerLeaveApprove") + ": " + employeeName(record.employeeMockId),
            onClick: () => review(record, "approved") },
          { label: t("employerLeaveReject"), ariaLabel: t("employerLeaveReject") + ": " + employeeName(record.employeeMockId),
            onClick: () => reject(record) }
        ] : [])
      ]
    });
    root.querySelector("[data-leave-table]").replaceChildren(tableElement);
  }
  function warnings() {
    const target = root.querySelector("[data-leave-warnings]");
    target.replaceChildren(...(overview.unmatchedRequests.length ? [window.HRFeedback.createAlert({
      type: "warning",
      message: t("employerLeaveUnmatched").replace("{count}", number(overview.unmatchedRequests.length))
    })] : []));
  }
  function loading() {
    root.querySelector("[data-leave-status]").replaceChildren(window.HRFeedback.createLoadingState(t("employerLeaveLoading")));
    root.querySelector("[data-leave-summary]").replaceChildren();
    root.querySelector("[data-leave-table]").replaceChildren();
    root.querySelector("[data-leave-add]").disabled = true;
  }
  function errorState() {
    root.querySelector("[data-leave-status]").replaceChildren(window.HRFeedback.createAlert({
      type: "error", title: t("employerLeaveLoadErrorTitle"), message: t("employerLeaveLoadErrorText")
    }));
    root.querySelector("[data-leave-summary]").replaceChildren();
    root.querySelector("[data-leave-table]").replaceChildren();
    root.querySelector("[data-leave-add]").disabled = true;
  }
  async function load() {
    const thisVersion = ++version;
    try {
      const next = await window.HREmployerLeaveService.getOverview(filters);
      if (root !== activeRoot || thisVersion !== version) return;
      overview = next;
      state = "ready";
      root.querySelector("[data-leave-status]").replaceChildren();
      root.querySelector("[data-leave-add]").disabled = false;
      warnings();
      summary();
      table();
    } catch (error) {
      console.error("Could not load leave request demo data.", error);
      if (root !== activeRoot || thisVersion !== version) return;
      state = "error";
      errorState();
    }
  }
  function edit(record) {
    openForm({
      mode: "edit", mockId: record.mockId,
      values: {
        employeeMockId: record.employeeMockId, leaveType: record.leaveType,
        startDate: record.startDate, endDate: record.endDate, reason: record.reason,
        requestDate: record.requestDate, reviewerComments: record.reviewerComments
      }, errors: {}
    });
  }
  function field(stateValue, name, type, key, required, value, options, placeholder, error) {
    const wrapper = window.HRFormFields.create({
      id: "employerLeave" + name, name, type, label: t(key), required, value,
      options, placeholder, error
    });
    wrapper.querySelector(".form-field__control").dataset.leaveField = "";
    return wrapper;
  }
  function createForm(dialog, current) {
    const form = document.createElement("form");
    const heading = document.createElement("h2");
    const fields = document.createElement("div");
    const actions = document.createElement("div");
    heading.id = "employer-leave-form-heading";
    heading.textContent = t(current.mode === "edit" ? "employerLeaveEditTitle" : "employerLeaveCreateTitle");
    form.className = "employer-record-form";
    form.noValidate = true;
    form.setAttribute("aria-labelledby", heading.id);
    fields.className = "employer-form-grid";
    const employeeOptions = overview.employees.map((item) => ({
      value: item.mockId, label: item.fullName + " (" + item.employeeCode + ")"
    }));
    if (current.values.employeeMockId && !overview.employees.some((item) => item.mockId === current.values.employeeMockId)) {
      employeeOptions.unshift({ value: current.values.employeeMockId,
        label: t("employerLeaveEmployeeMissing").replace("{employee}", current.values.employeeMockId) });
    }
    const errorKey = (name, map) => current.errors[name] ? t(map[current.errors[name]] || "employerLeaveInvalid") : "";
    fields.append(
      field(current, "employeeMockId", "select", "employerLeaveEmployee", true, current.values.employeeMockId, employeeOptions, t("employerLeaveSelectEmployee"), errorKey("employeeMockId", { required: "employerLeaveRequired" })),
      field(current, "leaveType", "select", "employerLeaveTypeLabel", true, current.values.leaveType, types.map((value) => ({ value, label: t(typeKeys[value]) })), "", errorKey("leaveType", { required: "employerLeaveRequired" })),
      field(current, "startDate", "date", "employerLeaveStartDate", true, current.values.startDate, [], "", errorKey("startDate", { date: "employerLeaveInvalidDate" })),
      field(current, "endDate", "date", "employerLeaveEndDate", true, current.values.endDate, [], "", errorKey("endDate", { date: "employerLeaveInvalidDate", range: "employerLeaveEndBeforeStart" })),
      field(current, "reason", "textarea", "employerLeaveReason", true, current.values.reason, [], t("employerLeaveReasonPlaceholder"), errorKey("reason", { required: "employerLeaveRequired" })),
      field(current, "requestDate", "date", "employerLeaveRequestDate", true, current.values.requestDate, [], "", errorKey("requestDate", { date: "employerLeaveInvalidDate" })),
      field(current, "reviewerComments", "textarea", "employerLeaveReviewerComments", false, current.values.reviewerComments, [], t("employerLeaveReviewerPlaceholder"), errorKey("reviewerComments", { rejection: "employerLeaveRejectionRequired" }))
    );
    actions.className = "ui-dialog__actions";
    const cancel = document.createElement("button");
    cancel.type = "button"; cancel.className = "ui-button ui-button--secondary";
    cancel.textContent = t("cancelLabel"); cancel.addEventListener("click", () => dialog.close());
    const save = document.createElement("button");
    save.type = "submit"; save.className = "ui-button ui-button--primary"; save.textContent = t("employerFormSave");
    actions.append(cancel, save);
    form.append(fields, actions);
    form.addEventListener("input", () => {
      current.values = readForm(form);
    });
    form.addEventListener("change", () => {
      current.values = readForm(form);
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submit(dialog, form);
    });
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.replaceChildren(heading, form);
  }
  function readForm(form) {
    const data = new FormData(form);
    return {
      employeeMockId: String(data.get("employeeMockId") || ""),
      leaveType: String(data.get("leaveType") || ""),
      startDate: String(data.get("startDate") || ""),
      endDate: String(data.get("endDate") || ""),
      reason: String(data.get("reason") || ""),
      requestDate: String(data.get("requestDate") || ""),
      status: "pending",
      reviewerComments: String(data.get("reviewerComments") || "")
    };
  }
  async function submit(dialog, form) {
    const current = formState;
    current.values = readForm(form);
    const validation = window.HREmployerLeaveService.validateInput({
      ...current.values, status: "pending"
    });
    current.errors = validation.valid ? {} : { ...validation.errors };
    if (!validation.valid) { createForm(dialog, current); return; }
    const save = dialog.querySelector('button[type="submit"]');
    save.disabled = true;
    try {
      if (current.mode === "edit") await window.HREmployerLeaveService.updateRequest(current.mockId, current.values);
      else await window.HREmployerLeaveService.createRequest(current.values);
      dialog.close();
      window.HRFeedback.showToast(t(current.mode === "edit" ? "employerLeaveUpdateSuccess" : "employerLeaveCreateSuccess"), { type: "success" });
      formState = null;
      await load();
    } catch (error) {
      console.error("Could not save leave request.", error);
      showActionError(error);
    } finally { if (save.isConnected) save.disabled = false; }
  }
  function openForm(current) {
    formState = current;
    const dialog = root.querySelector("[data-leave-form]");
    createForm(dialog, current);
    dialog.showModal();
  }
  function add() {
    const today = new Date();
    const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    openForm({ mode: "create", mockId: null, errors: {}, values: {
      employeeMockId: "", leaveType: "annual", startDate: "", endDate: "",
      reason: "", requestDate: localDate, reviewerComments: ""
    } });
  }
  function reject(record) {
    const dialog = root.querySelector("[data-leave-review]");
    const form = document.createElement("form");
    const heading = document.createElement("h2");
    const message = document.createElement("p");
    const comments = window.HRFormFields.create({
      id: "employerLeaveRejectComments", name: "reviewerComments", type: "textarea",
      label: t("employerLeaveRejectionReason"), required: true,
      placeholder: t("employerLeaveRejectionPlaceholder")
    });
    const actions = document.createElement("div");
    heading.id = "employer-leave-review-heading";
    heading.textContent = t("employerLeaveRejectTitle");
    message.textContent = t("employerLeaveRejectConfirm").replace("{employee}", employeeName(record.employeeMockId));
    form.noValidate = true;
    form.className = "employer-record-form";
    form.setAttribute("aria-labelledby", heading.id);
    actions.className = "ui-dialog__actions";
    const cancel = document.createElement("button");
    cancel.type = "button"; cancel.className = "ui-button ui-button--secondary";
    cancel.textContent = t("cancelLabel"); cancel.addEventListener("click", () => dialog.close());
    const confirm = document.createElement("button");
    confirm.type = "submit"; confirm.className = "ui-button ui-button--primary";
    confirm.textContent = t("employerLeaveReject");
    actions.append(cancel, confirm);
    form.append(comments, actions);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const reasonControl = form.elements.namedItem("reviewerComments");
      const reason = String(reasonControl.value || "").trim();
      if (!reason) {
        reasonControl.closest(".form-field").replaceWith(window.HRFormFields.create({
          id: "employerLeaveRejectComments", name: "reviewerComments", type: "textarea",
          label: t("employerLeaveRejectionReason"), required: true,
          value: reason, error: t("employerLeaveRejectionRequired")
        }));
        return;
      }
      confirm.disabled = true;
      try {
        await window.HREmployerLeaveService.reviewRequest(record.mockId, "rejected", reason);
        dialog.close();
        window.HRFeedback.showToast(t("employerLeaveRejectedSuccess"), { type: "success" });
        await load();
      } catch (error) {
        console.error("Could not reject leave request.", error);
        showActionError(error);
      } finally { confirm.disabled = false; }
    });
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.replaceChildren(heading, message, form);
    dialog.showModal();
  }
  function review(record, status) {
    if (status === "rejected") { reject(record); return; }
    window.HRFeedback.confirm({
      title: t("employerLeaveApproveTitle"),
      message: t("employerLeaveApproveConfirm").replace("{employee}", employeeName(record.employeeMockId)),
      cancelLabel: t("cancelLabel"), confirmLabel: t("employerLeaveApprove"),
      onConfirm: async () => {
        try {
          await window.HREmployerLeaveService.reviewRequest(record.mockId, "approved", "");
          window.HRFeedback.showToast(t("employerLeaveApprovedSuccess"), { type: "success" });
          await load();
        } catch (error) {
          console.error("Could not approve leave request.", error);
          showActionError(error);
        }
      }
    });
  }
  function showActionError(error) {
    const key = error.code === "employee-not-found" ? "employerLeaveEmployeeUnavailableError"
      : error.code === "rejection-reason-required" ? "employerLeaveRejectionRequired"
        : "employerLeaveActionError";
    window.HRFeedback.showToast(t(key), { type: "error" });
  }
  function languageChange() {
    if (!root || state !== "ready") return;
    filtersUI(); load();
    if (selected && root.querySelector("[data-leave-details]").open) details(selected);
    if (formState && root.querySelector("[data-leave-form]").open) createForm(root.querySelector("[data-leave-form]"), formState);
  }
  async function mount(target) {
    if (!target) return;
    root = target; activeRoot = target; overview = null;
    filters = { search: "", status: "", leaveType: "", fromDate: "", toDate: "" };
    state = "loading"; loading(); filtersUI();
    root.querySelector("[data-leave-add]").addEventListener("click", add);
    root.querySelector("[data-leave-form]").addEventListener("close", () => { formState = null; });
    if (!languageBound) { window.addEventListener("hr:languagechange", languageChange); languageBound = true; }
    await load();
  }
  return { mount };
})();
