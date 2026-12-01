window.HRSuperAdminCompanies = (function () {
  const statusKeys = {
    pending: "superAdminStatusPending",
    approved: "superAdminStatusApproved",
    rejected: "superAdminStatusRejected"
  };
  let activeRoot = null;
  let companies = [];
  let filters = { search: "", status: "", industry: "" };
  let selectedCompany = null;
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
    const date = new Date(value + "T12:00:00");
    if (Number.isNaN(date.getTime())) return translate("superAdminDateUnavailable");
    return new Intl.DateTimeFormat(currentLanguage(), { dateStyle: "medium" }).format(date);
  }

  function createStatusBadge(status) {
    if (!statusKeys[status]) throw new Error("Unsupported Super Admin company status: " + status);
    const badge = document.createElement("span");
    badge.className = "super-admin-status-chip super-admin-status-chip--" + status;
    badge.textContent = translate(statusKeys[status]);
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
    const industryKeys = Array.from(new Set(companies.map((company) => company.industryKey)))
      .sort((left, right) => translate(left).localeCompare(translate(right), currentLanguage()));
    const industry = window.HRFilterBar.createStatus({
      name: "company-industry",
      label: translate("superAdminCompaniesIndustryLabel"),
      placeholder: translate("superAdminCompaniesAnyIndustry"),
      value: filters.industry,
      options: industryKeys.map((value) => ({ value, label: translate(value) }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("superAdminCompaniesClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", status: "", industry: "" };
      createFilterControls(root);
      renderResults(root);
    });

    [search.querySelector("input"), status.querySelector("select"), industry.querySelector("select")]
      .forEach((control) => {
        control.addEventListener(control.tagName === "INPUT" ? "input" : "change", () => {
          filters = {
            search: search.querySelector("input").value,
            status: status.querySelector("select").value,
            industry: industry.querySelector("select").value
          };
          renderResults(root);
        });
      });

    container.replaceChildren(window.HRFilterBar.createLayout(
      [search, status, industry, clear],
      { label: translate("superAdminCompaniesFiltersLabel") }
    ));
  }

  function createContactCell(company) {
    const contact = document.createElement("div");
    contact.className = "super-admin-companies__contact";
    const name = document.createElement("span");
    const email = document.createElement("span");
    name.textContent = company.contactPerson || translate("superAdminCompanyNotProvided");
    email.textContent = company.email || "";
    contact.append(name, email);
    return contact;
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
          key: "industryKey",
          label: translate("superAdminCompaniesColumnIndustry"),
          sortable: true,
          sortValue: (company) => translate(company.industryKey),
          render: (company) => translate(company.industryKey)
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
          key: "contactPerson",
          label: translate("superAdminCompaniesColumnContact"),
          render: (company) => createContactCell(company)
        },
        {
          key: "status",
          label: translate("superAdminCompaniesColumnStatus"),
          sortable: true,
          sortValue: (company) => company.status,
          render: (company) => createStatusBadge(company.status)
        }
      ],
      rows,
      actions: (company) => [{
        label: translate("superAdminCompaniesViewDetails"),
        ariaLabel: translate("superAdminCompaniesViewDetails") + ": " + company.companyName,
        onClick: () => openCompanyDetails(root, company)
      }]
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
    setDetailRow(details, "superAdminCompaniesFieldIndustry", translate(company.industryKey));
    setDetailRow(details, "superAdminCompaniesFieldRegistrationDate", formatDate(company.registeredAt));
    setDetailRow(details, "superAdminCompaniesFieldStatus", createStatusBadge(company.status));
    setDetailRow(details, "superAdminCompaniesFieldContact", company.contactPerson || translate("superAdminCompanyNotProvided"));
    setDetailRow(details, "superAdminCompaniesFieldEmail", company.email || translate("superAdminCompanyNotProvided"));

    const website = document.createElement("span");
    if (company.website) {
      const websiteUrl = new URL(company.website);
      const link = document.createElement("a");
      link.href = websiteUrl.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = company.website;
      website.appendChild(link);
    }
    setDetailRow(
      details,
      "superAdminCompaniesFieldWebsite",
      website.childNodes.length ? website : translate("superAdminCompanyNotProvided")
    );
    setDetailRow(
      details,
      "superAdminCompaniesFieldDescription",
      company.descriptionKey
        ? translate(company.descriptionKey)
        : translate("superAdminCompanyNotProvided")
    );
    if (company.rejectionReason) {
      setDetailRow(details, "superAdminCompaniesFieldRejectionReason", company.rejectionReason);
    }
    actions.appendChild(close);
    dialog.replaceChildren(heading, details, actions);
  }

  function openCompanyDetails(root, company) {
    selectedCompany = company;
    const dialog = root.querySelector("[data-company-details]");
    renderCompanyDetails(dialog, company);
    dialog.showModal();
  }

  function showLoading(root) {
    const status = root.querySelector("[data-companies-status]");
    status.replaceChildren(window.HRFeedback.createLoadingState(translate("superAdminCompaniesLoading")));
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
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", status: "", industry: "" };
    selectedCompany = null;
    viewState = "loading";
    showLoading(root);

    if (!languageListenerBound) {
      window.addEventListener("hr:languagechange", handleLanguageChange);
      languageListenerBound = true;
    }

    try {
      companies = await window.HRSuperAdminCompaniesService.getAllCompanies();
      if (root !== activeRoot) return;
      viewState = "ready";
      clearStatus(root);
      createFilterControls(root);
      await renderResults(root);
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
