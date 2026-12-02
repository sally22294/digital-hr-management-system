window.HRSuperAdminCompanies = (function () {
  const statusKeys = {
    pending: "superAdminStatusPending",
    approved: "superAdminStatusApproved",
    rejected: "superAdminStatusRejected"
  };
  let activeRoot = null;
  let companySchema = null;
  let filters = { search: "", status: "" };
  let selectedCompany = null;
  let editorState = null;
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

  function formatDate(value) {
    const date = typeof value === "string" && value.length === 10
      ? new Date(value + "T12:00:00")
      : new Date(value);
    if (Number.isNaN(date.getTime())) return translate("superAdminDateUnavailable");
    return new Intl.DateTimeFormat(currentLanguage(), { dateStyle: "medium" }).format(date);
  }

  function createStatusBadge(status) {
    const badge = document.createElement("span");
    const normalizedStatus = String(status || "unknown").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    badge.className = "super-admin-status-chip super-admin-status-chip--" + normalizedStatus;
    badge.textContent = statusKeys[status] ? translate(statusKeys[status]) : String(status || translate("jobSeekerStatusUnavailable"));
    return badge;
  }

  function createFilterControls(root) {
    const container = root.querySelector("[data-companies-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "company-search",
      placeholder: translate("superAdminCompaniesSearchPlaceholder"),
      label: translate("superAdminCompaniesSearchLabel"),
      value: filters.search
    });
    const status = window.HRFilterBar.createStatus({
      name: "company-status",
      label: translate("superAdminCompaniesStatusLabel"),
      placeholder: translate("superAdminCompaniesAnyStatus"),
      value: filters.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("superAdminCompaniesClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", status: "" };
      createFilterControls(root);
      renderResults(root);
    });

    [search.querySelector("input"), status.querySelector("select")]
      .forEach((control) => {
        control.addEventListener(control.tagName === "INPUT" ? "input" : "change", () => {
          filters = {
            search: search.querySelector("input").value,
            status: status.querySelector("select").value
          };
          renderResults(root);
        });
      });

    container.replaceChildren(window.HRFilterBar.createLayout(
      [search, status, clear],
      { label: translate("superAdminCompaniesFiltersLabel") }
    ));
  }

  function createEmailCell(company) {
    const email = document.createElement("span");
    email.textContent = company.email || translate("superAdminCompanyNotProvided");
    return email;
  }

  function createSubscriptionCell(company) {
    const subscriptions = company.subscriptions || [];
    if (!subscriptions.length) return translate("superAdminCompaniesNoSubscriptions");
    return subscriptions.map((subscription) => {
      const plan = subscription.planName || translate("superAdminCompanyNotProvided");
      const status = subscription.status || translate("superAdminCompanyNotProvided");
      return plan + " (" + status + ")";
    }).join(", ");
  }

  function createTable(root, rows) {
    const table = window.HRDataTable.create({
      label: translate("superAdminCompaniesTableLabel"),
      pageSize: 8,
      emptyTitle: translate("superAdminCompaniesEmptyTitle"),
      emptyMessage: translate("superAdminCompaniesEmptyText"),
      actionsLabel: translate("actionsLabel"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "companyName",
          label: translate("superAdminCompaniesColumnName"),
          sortable: true,
          sortValue: (company) => company.companyName,
          render: (company) => {
            const name = document.createElement("strong");
            name.className = "super-admin-companies__name";
            name.textContent = company.companyName;
            return name;
          }
        },
        {
          key: "companyCode",
          label: translate("superAdminCompaniesColumnCode"),
          sortable: true,
          sortValue: (company) => company.companyCode || "",
          render: (company) => company.companyCode || translate("superAdminCompanyNotProvided")
        },
        {
          key: "registeredAt",
          label: translate("superAdminCompaniesColumnRegistrationDate"),
          sortable: true,
          sortValue: (company) => company.registeredAt,
          render: (company) => {
            const time = document.createElement("time");
            time.dateTime = company.registeredAt;
            time.textContent = formatDate(company.registeredAt);
            return time;
          }
        },
        {
          key: "email",
          label: translate("superAdminCompaniesColumnEmail"),
          render: (company) => createEmailCell(company)
        },
        {
          key: "status",
          label: translate("superAdminCompaniesColumnStatus"),
          sortable: true,
          sortValue: (company) => company.status,
          render: (company) => createStatusBadge(company.status)
        },
        {
          key: "subscriptions",
          label: translate("superAdminCompaniesColumnSubscriptions"),
          render: (company) => createSubscriptionCell(company)
        }
      ],
      rows,
      actions: (company) => [
        {
          label: translate("superAdminCompaniesViewDetails"),
          ariaLabel: translate("superAdminCompaniesViewDetails") + ": " + company.companyName,
          onClick: () => openCompanyDetails(root, company)
        },
        {
          label: translate("superAdminCompaniesEdit"),
          ariaLabel: translate("superAdminCompaniesEdit") + ": " + company.companyName,
          onClick: () => openCompanyEditor(root, company)
        }
      ]
    });
    root.querySelector("[data-companies-table]").replaceChildren(table);
  }

  function renderCount(root, count) {
    const formattedCount = new Intl.NumberFormat(currentLanguage()).format(count);
    root.querySelector("[data-companies-count]").textContent = translate(
      "superAdminCompaniesResultCount"
    ).replace("{count}", formattedCount);
  }

  async function renderResults(root) {
    const version = ++requestVersion;
    try {
      const rows = await window.HRSuperAdminCompaniesService.getCompanies(filters);
      if (root !== activeRoot || version !== requestVersion) return;
      renderCount(root, rows.length);
      createTable(root, rows);
    } catch (error) {
      console.error("Could not filter Super Admin company presentation data.", error);
      if (root !== activeRoot || version !== requestVersion) return;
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

  function renderCompanyDetails(dialog, company) {
    const heading = document.createElement("h2");
    const details = document.createElement("dl");
    const actions = document.createElement("div");
    const close = document.createElement("button");
    heading.id = "super-admin-company-detail-heading";
    heading.textContent = company.companyName;
    dialog.setAttribute("aria-labelledby", heading.id);
    details.className = "super-admin-company-dialog__details";
    actions.className = "ui-dialog__actions";
    close.type = "button";
    close.className = "ui-button ui-button--secondary";
    close.textContent = translate("superAdminCompaniesCloseDetails");
    close.addEventListener("click", () => dialog.close());

    setDetailRow(details, "superAdminCompaniesFieldName", company.companyName);
    setDetailRow(details, "superAdminCompaniesFieldCode", company.companyCode || translate("superAdminCompanyNotProvided"));
    setDetailRow(details, "superAdminCompaniesFieldRegistrationDate", formatDate(company.registeredAt));
    setDetailRow(details, "superAdminCompaniesFieldStatus", createStatusBadge(company.status));
    setDetailRow(details, "superAdminCompaniesFieldEmail", company.email || translate("superAdminCompanyNotProvided"));
    setDetailRow(details, "superAdminCompaniesFieldPhone", company.phone || translate("superAdminCompanyNotProvided"));
    setDetailRow(details, "superAdminCompaniesFieldAddress", company.address || translate("superAdminCompanyNotProvided"));
    setDetailRow(details, "superAdminCompaniesFieldTimeZone", company.timeZoneName || translate("superAdminCompanyNotProvided"));
    setDetailRow(details, "superAdminCompaniesFieldCurrency", company.defaultCurrency || translate("superAdminCompanyNotProvided"));
    setDetailRow(details, "superAdminCompaniesFieldSubscriptions", createSubscriptionDetails(company));
    actions.appendChild(close);
    dialog.replaceChildren(heading, details, actions);
  }

  function createSubscriptionDetails(company) {
    const subscriptions = company.subscriptions || [];
    if (!subscriptions.length) {
      return document.createTextNode(translate("superAdminCompaniesNoSubscriptions"));
    }

    const list = document.createElement("ul");
    list.className = "super-admin-company-dialog__subscriptions";
    subscriptions.forEach((subscription) => {
      const item = document.createElement("li");
      const plan = subscription.planName || translate("superAdminCompanyNotProvided");
      const status = subscription.status || translate("superAdminCompanyNotProvided");
      const dates = [
        subscription.startDate ? formatDate(subscription.startDate) : "",
        subscription.endDate ? formatDate(subscription.endDate) : ""
      ].filter(Boolean).join(" – ");
      item.textContent = [plan, status, dates].filter(Boolean).join(" · ");
      list.appendChild(item);
    });
    return list;
  }

  function openCompanyDetails(root, company) {
    selectedCompany = company;
    const dialog = root.querySelector("[data-company-details]");
    renderCompanyDetails(dialog, company);
    dialog.showModal();
  }

  function companyFieldLabel(fieldName) {
    const labels = {
      CompanyCode: "superAdminCompaniesFieldCode",
      CompanyName: "superAdminCompaniesFieldName",
      Email: "superAdminCompaniesFieldEmail",
      Phone: "superAdminCompaniesFieldPhone",
      Address: "superAdminCompaniesFieldAddress",
      TimeZoneName: "superAdminCompaniesFieldTimeZone",
      DefaultCurrency: "superAdminCompaniesFieldCurrency",
      CompanyStatus: "superAdminCompaniesFieldStatus",
      CreatedAt: "superAdminCompaniesFieldRegistrationDate"
    };
    return translate(labels[fieldName] || fieldName);
  }

  function companyFieldValue(company, fieldName) {
    if (!company) return "";
    const values = {
      CompanyCode: company.companyCode,
      CompanyName: company.companyName,
      Email: company.email,
      Phone: company.phone,
      Address: company.address,
      TimeZoneName: company.timeZoneName,
      DefaultCurrency: company.defaultCurrency,
      CompanyStatus: company.status,
      CreatedAt: company.registeredAt
    };
    return values[fieldName] == null ? "" : values[fieldName];
  }

  function createCompanyControl(field, value) {
    const typeMap = {
      date: "date",
      time: "time",
      datetime2: "datetime-local"
    };
    let controlValue = value == null ? "" : value;
    if (field.type === "datetime2" && typeof controlValue === "string" && controlValue.length > 16) {
      controlValue = controlValue.slice(0, 16);
    }
    const common = {
      id: "super-admin-company-" + field.name,
      name: field.name,
      label: companyFieldLabel(field.name),
      value: controlValue
    };

    if (field.name === "CompanyStatus") {
      return window.HRFormFields.create({
        ...common,
        type: "select",
        placeholder: translate("superAdminCompaniesChooseStatus"),
        options: Object.keys(statusKeys).map((status) => ({
          value: status,
          label: translate(statusKeys[status])
        }))
      });
    }

    const inputType = field.name === "Email"
      ? "email"
      : (typeMap[field.type] || "text");
    return window.HRFormFields.create({ ...common, type: inputType });
  }

  function renderCompanyEditor(root, company, values) {
    const dialog = root.querySelector("[data-company-editor]");
    const form = document.createElement("form");
    const heading = document.createElement("h2");
    const fields = document.createElement("div");
    const helper = document.createElement("p");
    const error = document.createElement("p");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const submit = document.createElement("button");
    const editing = Boolean(company);

    form.className = "database-module__form";
    heading.id = "super-admin-company-editor-heading";
    heading.textContent = translate(editing ? "superAdminCompaniesEditTitle" : "superAdminCompaniesAddTitle");
    dialog.setAttribute("aria-labelledby", heading.id);
    fields.className = "database-module__form-fields";
    helper.className = "super-admin-company-editor__helper";
    helper.textContent = editing ? translate("superAdminCompanyStatusManagedInRequests") : "";
    error.className = "super-admin-company-editor__error";
    error.setAttribute("role", "alert");
    error.hidden = true;
    actions.className = "ui-dialog__actions";
    cancel.type = "button";
    cancel.className = "ui-button ui-button--secondary";
    cancel.textContent = translate("cancelLabel");
    submit.type = "submit";
    submit.className = "ui-button ui-button--primary";
    submit.textContent = translate("superAdminCompaniesSave");

    companySchema.columns
      .filter((field) => !field.primaryKey && !(editing && field.name === "CompanyStatus"))
      .forEach((field) => {
        const value = values && Object.prototype.hasOwnProperty.call(values, field.name)
          ? values[field.name]
          : companyFieldValue(company, field.name);
        fields.appendChild(createCompanyControl(field, value));
      });

    actions.append(cancel, submit);
    form.append(heading, helper, error, fields, actions);
    dialog.replaceChildren(form);

    cancel.addEventListener("click", () => dialog.close());
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      error.hidden = true;
      error.textContent = "";
      submit.disabled = true;
      const formValues = {};
      new FormData(form).forEach((value, key) => {
        formValues[key] = value;
      });

      try {
        if (editing) {
          await window.HRSuperAdminCompaniesService.updateCompany(company.mockId, formValues);
        } else {
          await window.HRSuperAdminCompaniesService.createCompany(formValues);
        }
        dialog.close();
        editorState = null;
        selectedCompany = null;
        clearStatus(root);
        await renderResults(root);
        window.HRFeedback.showToast(
          translate(editing ? "superAdminCompaniesUpdateSuccess" : "superAdminCompaniesCreateSuccess"),
          { type: "success" }
        );
      } catch (saveError) {
        console.error("Could not save Super Admin company data.", saveError);
        error.textContent = saveError.code === "invalid-field-value"
          ? translate("superAdminCompanyValidationError")
          : translate("superAdminCompanySaveError");
        error.hidden = false;
        submit.disabled = false;
      }
    });
  }

  function openCompanyEditor(root, company) {
    const dialog = root.querySelector("[data-company-editor]");
    editorState = { company };
    renderCompanyEditor(root, company, null);
    if (!dialog.open && typeof dialog.showModal === "function") dialog.showModal();
    else if (!dialog.open) dialog.setAttribute("open", "");
    const firstControl = dialog.querySelector("input, select, textarea");
    if (firstControl) firstControl.focus();
  }

  function showLoading(root) {
    const status = root.querySelector("[data-companies-status]");
    status.replaceChildren(window.HRFeedback.createLoadingState(translate("superAdminCompaniesLoading")));
    root.querySelector("[data-companies-add]").disabled = true;
    root.querySelector("[data-companies-count]").textContent = "";
    root.querySelector("[data-companies-table]").replaceChildren();
  }

  function showError(root) {
    const status = root.querySelector("[data-companies-status]");
    status.replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("superAdminCompaniesErrorTitle"),
      message: translate("superAdminCompaniesErrorText")
    }));
    root.querySelector("[data-companies-add]").disabled = true;
    root.querySelector("[data-companies-count]").textContent = "";
    root.querySelector("[data-companies-table]").replaceChildren();
  }

  function clearStatus(root) {
    root.querySelector("[data-companies-status]").replaceChildren();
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
    renderResults(activeRoot);
    if (selectedCompany) {
      const dialog = activeRoot.querySelector("[data-company-details]");
      if (dialog.open) renderCompanyDetails(dialog, selectedCompany);
    }
    const editorDialog = activeRoot.querySelector("[data-company-editor]");
    if (editorState && editorDialog.open) {
      const formValues = {};
      new FormData(editorDialog.querySelector("form")).forEach((value, key) => {
        formValues[key] = value;
      });
      renderCompanyEditor(activeRoot, editorState.company, formValues);
    }
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", status: "" };
    selectedCompany = null;
    editorState = null;
    viewState = "loading";
    showLoading(root);

    if (!languageListenerBound) {
      window.addEventListener("hr:languagechange", handleLanguageChange);
      languageListenerBound = true;
    }

    try {
      companySchema = (await window.HRDatabaseDemoService.getSchema()).tables.Companies;
      await window.HRSuperAdminCompaniesService.getAllCompanies();
      if (root !== activeRoot) return;
      viewState = "ready";
      root.querySelector("[data-companies-add]").disabled = false;
      clearStatus(root);
      createFilterControls(root);
      await renderResults(root);
      root.querySelector("[data-company-details]").addEventListener("close", () => {
        selectedCompany = null;
      });
      root.querySelector("[data-company-editor]").addEventListener("close", () => {
        editorState = null;
      });
      root.querySelector("[data-companies-add]").addEventListener("click", () => {
        openCompanyEditor(root, null);
      });
    } catch (error) {
      console.error("Could not load Super Admin company presentation data.", error);
      if (root !== activeRoot) return;
      viewState = "error";
      showError(root);
    }
  }

  function validateDetailsDialog(dialog, company) {
    if (!dialog || typeof dialog.showModal !== "function" || !company) {
      throw new Error("A company details dialog and company record are required.");
    }
  }

  return {
    mount,
    renderDetails(dialog, company) {
      validateDetailsDialog(dialog, company);
      renderCompanyDetails(dialog, company);
    },
    showDetails(dialog, company) {
      validateDetailsDialog(dialog, company);
      renderCompanyDetails(dialog, company);
      dialog.showModal();
    }
  };
})();
