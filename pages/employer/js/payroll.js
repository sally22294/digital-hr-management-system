window.HREmployerPayroll = (function () {
  const statuses = ["draft", "processing", "paid"];
  const statusKeys = {
    draft: "employerPayrollStatusDraft",
    processing: "employerPayrollStatusProcessing",
    paid: "employerPayrollStatusPaid"
  };
  const summaryDefs = [
    { key: "totalRecords", label: "employerPayrollTotalRecords" },
    { key: "totalGrossSalary", label: "employerPayrollGross" },
    { key: "totalDeductions", label: "employerPayrollDeductions" },
    { key: "totalNetSalary", label: "employerPayrollNet" }
  ];
  let root = null;
  let activeRoot = null;
  let overview = null;
  let filters = { search: "", period: "", paymentStatus: "" };
  let formState = null;
  let selected = null;
  let version = 0;
  let viewState = "idle";
  let languageBound = false;

  function t(key) { return window.HRLocalization.translate(key); }
  function lang() { return document.documentElement.lang || "en"; }
  function number(value) { return new Intl.NumberFormat(lang(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value); }
  function currency(value) { return number(value) + " " + t("employerPayrollCurrencyLabel"); }
  function date(value) {
    return value ? new Intl.DateTimeFormat(lang(), { dateStyle: "medium" }).format(new Date(value + "T12:00:00"))
      : t("employerPayrollNotProvided");
  }
  function employee(id) { return overview.employees.find((item) => item.mockId === id) || null; }
  function employeeName(id) {
    const item = employee(id);
    return item ? item.fullName + " (" + item.employeeCode + ")"
      : t("employerPayrollEmployeeMissing").replace("{employee}", id);
  }
  function periodLabel(period) {
    const [year, month] = period.split("-").map(Number);
    return new Intl.DateTimeFormat(lang(), { month: "long", year: "numeric", timeZone: "UTC" })
      .format(new Date(Date.UTC(year, month - 1, 1)));
  }
  function badge(status) {
    const item = document.createElement("span");
    item.className = "super-admin-status-chip employer-payroll-status employer-payroll-status--" + status;
    item.textContent = t(statusKeys[status]);
    return item;
  }
  function summary() {
    const target = root.querySelector("[data-payroll-summary]");
    target.replaceChildren(...summaryDefs.map((item) => {
      const card = document.createElement("article");
      const heading = document.createElement("h2");
      const value = document.createElement("p");
      card.className = "super-admin-stat-card employer-record-summary-card";
      heading.className = "super-admin-stat-card__label";
      heading.textContent = t(item.label);
      value.className = "super-admin-stat-card__value";
      value.textContent = item.key === "totalRecords" ? new Intl.NumberFormat(lang()).format(overview.summary[item.key])
        : currency(overview.summary[item.key]);
      card.append(heading, value);
      return card;
    }));
  }
  function filtersUI() {
    const box = root.querySelector("[data-payroll-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "payroll-search", label: t("employerPayrollSearchLabel"),
      placeholder: t("employerPayrollSearchPlaceholder"), value: filters.search
    });
    const period = window.HRFilterBar.createStatus({
      name: "payroll-period", label: t("employerPayrollPeriodLabel"),
      placeholder: t("employerPayrollAnyPeriod"), value: filters.period,
      options: overview ? overview.periods.map((value) => ({ value, label: periodLabel(value) })) : []
    });
    const status = window.HRFilterBar.createStatus({
      name: "payroll-status", label: t("employerPayrollStatusLabel"),
      placeholder: t("employerPayrollAnyStatus"), value: filters.paymentStatus,
      options: statuses.map((value) => ({ value, label: t(statusKeys[value]) }))
    });
    const clear = document.createElement("button");
    clear.type = "button"; clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = t("employerPayrollClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", period: "", paymentStatus: "" };
      filtersUI(); load();
    });
    const controls = [search.querySelector("input"), period.querySelector("select"), status.querySelector("select")];
    controls.forEach((control, index) => {
      control.addEventListener(index === 0 ? "input" : "change", () => {
        filters = { search: controls[0].value, period: controls[1].value, paymentStatus: controls[2].value };
        load();
      });
    });
    box.replaceChildren(window.HRFilterBar.createLayout(
      [search, period, status, clear], { label: t("employerPayrollFiltersLabel") }
    ));
  }
  function details(record) {
    const dialog = root.querySelector("[data-payroll-details]");
    const heading = document.createElement("h2");
    const list = document.createElement("dl");
    const actions = document.createElement("div");
    const close = document.createElement("button");
    heading.id = "employer-payroll-details-heading";
    heading.textContent = t("employerPayrollDetailsTitle");
    list.className = "super-admin-company-dialog__details";
    [
      ["employerPayrollEmployee", employeeName(record.employeeMockId)],
      ["employerPayrollPeriodLabel", periodLabel(record.period)],
      ["employerPayrollBasicSalary", currency(record.basicSalary)],
      ["employerPayrollAllowances", currency(record.allowances)],
      ["employerPayrollGross", currency(record.grossSalary)],
      ["employerPayrollDeductions", currency(record.deductions)],
      ["employerPayrollNet", currency(record.netSalary)],
      ["employerPayrollStatusLabel", badge(record.paymentStatus)],
      ["employerPayrollPaymentDate", date(record.paymentDate)],
      ["employerPayrollNotes", record.notes || t("employerPayrollNotProvided")]
    ].forEach(([key, value]) => {
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = t(key);
      description.append(value instanceof Node ? value : document.createTextNode(value));
      list.append(term, description);
    });
    actions.className = "ui-dialog__actions";
    close.type = "button"; close.className = "ui-button ui-button--secondary";
    close.textContent = t("employerPayrollClose");
    close.addEventListener("click", () => dialog.close());
    actions.appendChild(close);
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.replaceChildren(heading, list, actions);
    dialog.showModal();
  }
  function table() {
    root.querySelector("[data-payroll-count]").textContent = t("employerPayrollResultCount")
      .replace("{count}", new Intl.NumberFormat(lang()).format(overview.records.length));
    const tableElement = window.HRDataTable.create({
      label: t("employerPayrollTableLabel"), pageSize: 8,
      emptyTitle: t("employerPayrollEmptyTitle"), emptyMessage: t("employerPayrollEmptyText"),
      actionsLabel: t("actionsLabel"), previousLabel: t("previousLabel"), nextLabel: t("nextLabel"),
      pageLabel: t("pageLabel"), sortLabel: t("sortLabel"),
      columns: [
        { key: "employeeMockId", label: t("employerPayrollEmployee"), sortable: true,
          sortValue: (record) => (employee(record.employeeMockId) || {}).fullName || record.employeeMockId,
          render: (record) => employeeName(record.employeeMockId) },
        { key: "period", label: t("employerPayrollPeriodLabel"), sortable: true, render: (record) => periodLabel(record.period) },
        { key: "grossSalary", label: t("employerPayrollGross"), sortable: true, render: (record) => currency(record.grossSalary) },
        { key: "deductions", label: t("employerPayrollDeductions"), sortable: true, render: (record) => currency(record.deductions) },
        { key: "netSalary", label: t("employerPayrollNet"), sortable: true, render: (record) => currency(record.netSalary) },
        { key: "paymentStatus", label: t("employerPayrollStatusLabel"), sortable: true, render: (record) => badge(record.paymentStatus) }
      ],
      rows: overview.records,
      actions: (record) => [
        { label: t("employerPayrollView"), ariaLabel: t("employerPayrollView") + ": " + employeeName(record.employeeMockId),
          onClick: () => { selected = record; details(record); } },
        { label: t("employerPayrollEdit"), ariaLabel: t("employerPayrollEdit") + ": " + employeeName(record.employeeMockId),
          onClick: () => edit(record) },
        { label: t("employerPayrollDelete"), ariaLabel: t("employerPayrollDelete") + ": " + employeeName(record.employeeMockId),
          onClick: () => confirmDelete(record) }
      ]
    });
    root.querySelector("[data-payroll-table]").replaceChildren(tableElement);
  }
  function warnings() {
    const target = root.querySelector("[data-payroll-warnings]");
    target.replaceChildren(...(overview.unmatchedRecords.length ? [window.HRFeedback.createAlert({
      type: "warning", message: t("employerPayrollUnmatched").replace(
        "{count}", new Intl.NumberFormat(lang()).format(overview.unmatchedRecords.length)
      )
    })] : []));
  }
  function loading() {
    root.querySelector("[data-payroll-status]").replaceChildren(window.HRFeedback.createLoadingState(t("employerPayrollLoading")));
    root.querySelector("[data-payroll-summary]").replaceChildren();
    root.querySelector("[data-payroll-table]").replaceChildren();
    root.querySelector("[data-payroll-add]").disabled = true;
  }
  function errorState() {
    root.querySelector("[data-payroll-status]").replaceChildren(window.HRFeedback.createAlert({
      type: "error", title: t("employerPayrollLoadErrorTitle"), message: t("employerPayrollLoadErrorText")
    }));
    root.querySelector("[data-payroll-summary]").replaceChildren();
    root.querySelector("[data-payroll-table]").replaceChildren();
    root.querySelector("[data-payroll-add]").disabled = true;
  }
  async function load() {
    const thisVersion = ++version;
    try {
      const next = await window.HREmployerPayrollService.getOverview(filters);
      if (root !== activeRoot || thisVersion !== version) return;
      overview = next; viewState = "ready";
      root.querySelector("[data-payroll-status]").replaceChildren();
      root.querySelector("[data-payroll-add]").disabled = false;
      filtersUI(); warnings(); summary(); table();
    } catch (error) {
      console.error("Could not load payroll demo data.", error);
      if (root !== activeRoot || thisVersion !== version) return;
      viewState = "error"; errorState();
    }
  }
  function edit(record) {
    openForm({ mode: "edit", mockId: record.mockId, errors: {}, values: {
      employeeMockId: record.employeeMockId, period: record.period,
      basicSalary: String(record.basicSalary), allowances: String(record.allowances),
      deductions: String(record.deductions), paymentStatus: record.paymentStatus,
      paymentDate: record.paymentDate, notes: record.notes
    } });
  }
  function createForm(dialog, current) {
    const form = document.createElement("form");
    const heading = document.createElement("h2");
    const fields = document.createElement("div");
    const actions = document.createElement("div");
    heading.id = "employer-payroll-form-heading";
    heading.textContent = t(current.mode === "edit" ? "employerPayrollEditTitle" : "employerPayrollCreateTitle");
    form.className = "employer-record-form"; form.noValidate = true;
    form.setAttribute("aria-labelledby", heading.id); fields.className = "employer-form-grid";
    const employeeOptions = overview.employees.map((item) => ({
      value: item.mockId, label: item.fullName + " (" + item.employeeCode + ")"
    }));
    if (current.values.employeeMockId && !overview.employees.some((item) => item.mockId === current.values.employeeMockId)) {
      employeeOptions.unshift({ value: current.values.employeeMockId,
        label: t("employerPayrollEmployeeMissing").replace("{employee}", current.values.employeeMockId) });
    }
    const definitions = [
      { name: "employeeMockId", type: "select", label: "employerPayrollEmployee", required: true,
        options: employeeOptions, placeholder: "employerPayrollSelectEmployee" },
      { name: "period", type: "month", label: "employerPayrollPeriodLabel", required: true },
      { name: "basicSalary", type: "number", label: "employerPayrollBasicSalary", required: true },
      { name: "allowances", type: "number", label: "employerPayrollAllowances", required: true },
      { name: "deductions", type: "number", label: "employerPayrollDeductions", required: true },
      { name: "paymentStatus", type: "select", label: "employerPayrollStatusLabel", required: true,
        options: statuses.map((value) => ({ value, label: t(statusKeys[value]) })) },
      { name: "paymentDate", type: "date", label: "employerPayrollPaymentDate" },
      { name: "notes", type: "textarea", label: "employerPayrollNotes", placeholder: "employerPayrollNotesPlaceholder" }
    ];
    const errorMessages = {
      employeeMockId: { required: "employerPayrollRequired" },
      period: { period: "employerPayrollInvalidPeriod", duplicate: "employerPayrollDuplicatePeriod" },
      basicSalary: { amount: "employerPayrollInvalidAmount" },
      allowances: { amount: "employerPayrollInvalidAmount" },
      deductions: { amount: "employerPayrollInvalidAmount", "exceeds-gross": "employerPayrollDeductionsExceedGross" },
      paymentStatus: { status: "employerPayrollInvalidStatus" },
      paymentDate: { date: "employerPayrollInvalidDate", required: "employerPayrollPaidDateRequired" }
    };
    const controls = definitions.map((definition) => {
      const errorKey = errorMessages[definition.name] && errorMessages[definition.name][current.errors[definition.name]];
      const wrapper = window.HRFormFields.create({
        id: "employerPayroll" + definition.name, name: definition.name,
        type: definition.type, label: t(definition.label),
        placeholder: definition.placeholder ? t(definition.placeholder) : "",
        value: current.values[definition.name], required: Boolean(definition.required),
        options: definition.options, error: errorKey ? t(errorKey) : ""
      });
      const control = wrapper.querySelector(".form-field__control");
      control.dataset.payrollField = "";
      if (["basicSalary", "allowances", "deductions"].includes(definition.name)) {
        control.min = "0"; control.step = "0.01";
      }
      return wrapper;
    });
    const currencyNote = document.createElement("p");
    currencyNote.className = "employer-form-help";
    currencyNote.textContent = t("employerPayrollCurrencyNote");
    fields.append(...controls.slice(0, 5), currencyNote, ...controls.slice(5));
    actions.className = "ui-dialog__actions";
    const cancel = document.createElement("button");
    cancel.type = "button"; cancel.className = "ui-button ui-button--secondary";
    cancel.textContent = t("cancelLabel"); cancel.addEventListener("click", () => dialog.close());
    const save = document.createElement("button");
    save.type = "submit"; save.className = "ui-button ui-button--primary"; save.textContent = t("employerFormSave");
    actions.append(cancel, save); form.append(fields, actions);
    form.addEventListener("input", () => { current.values = readForm(form); });
    form.addEventListener("change", () => { current.values = readForm(form); });
    form.addEventListener("submit", (event) => { event.preventDefault(); submit(dialog, form); });
    dialog.setAttribute("aria-labelledby", heading.id); dialog.replaceChildren(heading, form);
  }
  function readForm(form) {
    const data = new FormData(form);
    return {
      employeeMockId: String(data.get("employeeMockId") || ""),
      period: String(data.get("period") || ""),
      basicSalary: data.get("basicSalary") === "" ? Number.NaN : Number(data.get("basicSalary")),
      allowances: data.get("allowances") === "" ? Number.NaN : Number(data.get("allowances")),
      deductions: data.get("deductions") === "" ? Number.NaN : Number(data.get("deductions")),
      paymentStatus: String(data.get("paymentStatus") || ""),
      paymentDate: String(data.get("paymentDate") || ""),
      notes: String(data.get("notes") || "")
    };
  }
  async function submit(dialog, form) {
    const current = formState; current.values = readForm(form);
    const validation = window.HREmployerPayrollService.validateInput(current.values);
    current.errors = validation.valid ? {} : { ...validation.errors };
    if (!validation.valid) { createForm(dialog, current); return; }
    const save = dialog.querySelector('button[type="submit"]'); save.disabled = true;
    try {
      if (current.mode === "edit") await window.HREmployerPayrollService.updateRecord(current.mockId, current.values);
      else await window.HREmployerPayrollService.createRecord(current.values);
      dialog.close();
      window.HRFeedback.showToast(t(current.mode === "edit" ? "employerPayrollUpdateSuccess" : "employerPayrollCreateSuccess"), { type: "success" });
      formState = null; await load();
    } catch (error) {
      if (error.code === "duplicate-period") current.errors = { period: "duplicate" };
      else { console.error("Could not save payroll record.", error); showActionError(error); }
      if (error.code === "duplicate-period") createForm(dialog, current);
    } finally { if (save.isConnected) save.disabled = false; }
  }
  function openForm(current) {
    formState = current;
    const dialog = root.querySelector("[data-payroll-form]");
    createForm(dialog, current); dialog.showModal();
  }
  function add() {
    const now = new Date();
    openForm({ mode: "create", mockId: null, errors: {}, values: {
      employeeMockId: "", period: now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0"),
      basicSalary: "0", allowances: "0", deductions: "0", paymentStatus: "draft", paymentDate: "", notes: ""
    } });
  }
  function showActionError(error) {
    window.HRFeedback.showToast(t(error.code === "employee-not-found"
      ? "employerPayrollEmployeeUnavailableError" : "employerPayrollActionError"), { type: "error" });
  }
  function confirmDelete(record) {
    window.HRFeedback.confirm({
      title: t("employerPayrollConfirmDeleteTitle"),
      message: t("employerPayrollConfirmDeleteText")
        .replace("{employee}", employeeName(record.employeeMockId))
        .replace("{period}", periodLabel(record.period)),
      cancelLabel: t("cancelLabel"), confirmLabel: t("employerPayrollDelete"),
      onConfirm: async () => {
        try {
          await window.HREmployerPayrollService.deleteRecord(record.mockId);
          window.HRFeedback.showToast(t("employerPayrollDeleteSuccess"), { type: "success" });
          await load();
        } catch (error) {
          console.error("Could not delete payroll record.", error);
          showActionError(error);
        }
      }
    });
  }
  function languageChange() {
    if (!root || viewState !== "ready") return;
    load();
    if (selected && root.querySelector("[data-payroll-details]").open) details(selected);
    if (formState && root.querySelector("[data-payroll-form]").open) createForm(root.querySelector("[data-payroll-form]"), formState);
  }
  async function mount(target) {
    if (!target) return;
    root = target; activeRoot = target; overview = null; filters = { search: "", period: "", paymentStatus: "" };
    viewState = "loading"; loading();
    root.querySelector("[data-payroll-add]").addEventListener("click", add);
    root.querySelector("[data-payroll-form]").addEventListener("close", () => { formState = null; });
    if (!languageBound) { window.addEventListener("hr:languagechange", languageChange); languageBound = true; }
    await load();
  }
  return { mount };
})();
