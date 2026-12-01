window.HRSuperAdminRequests = (function () {
  const statusKeys = {
    pending: "superAdminStatusPending",
    approved: "superAdminStatusApproved",
    rejected: "superAdminStatusRejected"
  };
  const summaryDefinitions = [
    { key: "totalRequests", labelKey: "superAdminRequestSummaryTotal" },
    { key: "pendingRequests", labelKey: "superAdminRequestSummaryPending" },
    { key: "approvedRequests", labelKey: "superAdminRequestSummaryApproved" },
    { key: "rejectedRequests", labelKey: "superAdminRequestSummaryRejected" }
  ];
  let activeRoot = null;
  let currentOverview = null;
  let selectedRequest = null;
  let filters = { search: "", status: "" };
  let requestVersion = 0;
  let viewState = "idle";
  let languageListenerBound = false;
  const updatesInProgress = new Set();

  function translate(key) {
    return window.HRLocalization
      ? window.HRLocalization.translate(key)
      : key;
  }

  function currentLanguage() {
    return document.documentElement.lang || "en";
  }

  function formatDate(value) {
    if (typeof value !== "string" || !value) return translate("superAdminDateUnavailable");
    const date = value.length === 10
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

  function renderSummary(root, summary) {
    const container = root.querySelector("[data-request-summary]");
    const cards = summaryDefinitions.map((definition) => {
      const card = document.createElement("article");
      const heading = document.createElement("div");
      const label = document.createElement("h2");
      const value = document.createElement("p");
      card.className = "super-admin-stat-card super-admin-request-summary-card";
      heading.className = "super-admin-stat-card__top";
      label.className = "super-admin-stat-card__label";
      label.textContent = translate(definition.labelKey);
      value.className = "super-admin-stat-card__value";
      value.textContent = new Intl.NumberFormat(currentLanguage()).format(summary[definition.key]);
      heading.appendChild(label);
      card.append(heading, value);
      return card;
    });
    container.replaceChildren(...cards);
  }

  function createFilterControls(root) {
    const container = root.querySelector("[data-request-filters]");
    const search = window.HRFilterBar.createSearch({
      name: "registration-request-search",
      placeholder: translate("superAdminRequestsSearchPlaceholder"),
      label: translate("superAdminRequestsSearchLabel"),
      value: filters.search
    });
    const status = window.HRFilterBar.createStatus({
      name: "registration-request-status",
      label: translate("superAdminRequestsStatusLabel"),
      placeholder: translate("superAdminRequestsAnyStatus"),
      value: filters.status,
      options: Object.keys(statusKeys).map((value) => ({
        value,
        label: translate(statusKeys[value])
      }))
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ui-button ui-button--secondary super-admin-companies__clear";
    clear.textContent = translate("superAdminRequestsClearFilters");
    clear.addEventListener("click", () => {
      filters = { search: "", status: "" };
      createFilterControls(root);
      renderResults(root);
    });

    [search.querySelector("input"), status.querySelector("select")].forEach((control) => {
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
      { label: translate("superAdminRequestsFiltersLabel") }
    ));
  }

  function createEmailCell(request) {
    const email = document.createElement("span");
    email.textContent = request.email || translate("superAdminCompanyNotProvided");
    return email;
  }

  function openRequestDetails(root, request) {
    selectedRequest = request;
    window.HRSuperAdminCompanies.showDetails(
      root.querySelector("[data-request-details]"),
      request
    );
  }

  function renderTable(root, requests) {
    const table = window.HRDataTable.create({
      label: translate("superAdminRequestsTableLabel"),
      pageSize: 8,
      emptyTitle: translate("superAdminRegistrationRequestsEmptyTitle"),
      emptyMessage: translate("superAdminRegistrationRequestsEmptyText"),
      actionsLabel: translate("actionsLabel"),
      previousLabel: translate("previousLabel"),
      nextLabel: translate("nextLabel"),
      pageLabel: translate("pageLabel"),
      sortLabel: translate("sortLabel"),
      columns: [
        {
          key: "companyName",
          label: translate("superAdminRequestsColumnCompany"),
          sortable: true,
          sortValue: (request) => request.companyName,
          render: (request) => {
            const name = document.createElement("strong");
            name.className = "super-admin-companies__name";
            name.textContent = request.companyName;
            return name;
          }
        },
        {
          key: "companyCode",
          label: translate("superAdminRequestsColumnCode"),
          sortable: true,
          sortValue: (request) => request.companyCode || "",
          render: (request) => request.companyCode || translate("superAdminCompanyNotProvided")
        },
        {
          key: "email",
          label: translate("superAdminRequestsColumnEmail"),
          render: (request) => createEmailCell(request)
        },
        {
          key: "registeredAt",
          label: translate("superAdminRequestsColumnSubmissionDate"),
          sortable: true,
          sortValue: (request) => request.registeredAt,
          render: (request) => {
            const time = document.createElement("time");
            time.dateTime = request.registeredAt;
            time.textContent = formatDate(request.registeredAt);
            return time;
          }
        },
        {
          key: "status",
          label: translate("superAdminRequestsColumnStatus"),
          sortable: true,
          sortValue: (request) => request.status,
          render: (request) => createStatusBadge(request.status)
        }
      ],
      rows: requests,
      actions: (request) => {
        const actions = [{
          label: translate("superAdminRequestViewDetails"),
          ariaLabel: translate("superAdminRequestViewDetails") + ": " + request.companyName,
          onClick: () => openRequestDetails(root, request)
        }];

        if (request.status === "pending") {
          actions.push(
            {
              label: translate("superAdminRequestApprove"),
              ariaLabel: translate("superAdminRequestApprove") + ": " + request.companyName,
              onClick: () => confirmApproval(root, request)
            },
            {
              label: translate("superAdminRequestReject"),
              ariaLabel: translate("superAdminRequestReject") + ": " + request.companyName,
              onClick: () => confirmRejection(root, request)
            }
          );
        }
        return actions;
      }
    });
    root.querySelector("[data-request-table]").replaceChildren(table);
  }

  function renderCount(root, count) {
    const formattedCount = new Intl.NumberFormat(currentLanguage()).format(count);
    root.querySelector("[data-request-count]").textContent = translate(
      "superAdminRequestsResultCount"
    ).replace("{count}", formattedCount);
  }

  async function renderResults(root) {
    const version = ++requestVersion;
    try {
      const requests = await window.HRSuperAdminCompaniesService.getRegistrationRequests(filters);
      if (root !== activeRoot || version !== requestVersion) return;
      renderCount(root, requests.length);
      renderTable(root, requests);
    } catch (error) {
      console.error("Could not filter Super Admin company registration requests.", error);
      if (root !== activeRoot || version !== requestVersion) return;
      showError(root);
    }
  }

  async function refreshOverview(root) {
    const overview = await window.HRSuperAdminCompaniesService.getRegistrationRequestOverview();
    if (root !== activeRoot) return;
    currentOverview = overview;
    renderSummary(root, overview.summary);
    const latestSelected = selectedRequest && overview.requests.find(
      (request) => request.mockId === selectedRequest.mockId
    );
    if (latestSelected) selectedRequest = latestSelected;
    clearStatus(root);
    await renderResults(root);
    const detailsDialog = root.querySelector("[data-request-details]");
    if (selectedRequest && detailsDialog.open) {
      window.HRSuperAdminCompanies.renderDetails(detailsDialog, selectedRequest);
    }
  }

  function confirmApproval(root, request) {
    window.HRFeedback.confirm({
      title: translate("superAdminRequestApproveConfirmTitle"),
      message: translate("superAdminRequestApproveConfirmText")
        .replace("{company}", request.companyName),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate("superAdminRequestApprove"),
      onConfirm() {
        processDecision(root, request, "approved");
      }
    });
  }

  function confirmRejection(root, request) {
    window.HRFeedback.confirm({
      title: translate("superAdminRequestRejectDialogTitle"),
      message: translate("superAdminRequestRejectDialogText")
        .replace("{company}", request.companyName),
      cancelLabel: translate("cancelLabel"),
      confirmLabel: translate("superAdminRequestReject"),
      onConfirm() {
        processDecision(root, request, "rejected");
      }
    });
  }

  async function processDecision(root, request, status) {
    if (updatesInProgress.has(request.mockId)) return;
    updatesInProgress.add(request.mockId);
    try {
      await window.HRSuperAdminCompaniesService.updateRequestStatus(
        request.mockId,
        status
      );
      await refreshOverview(root);
      const successKey = status === "approved"
        ? "superAdminRequestApproveSuccess"
        : "superAdminRequestRejectSuccess";
      window.HRFeedback.showToast(
        translate(successKey).replace("{company}", request.companyName),
        { type: "success" }
      );
    } catch (error) {
      console.error("Could not update a Super Admin company registration request.", error);
      const messageKey = error.code === "request-already-processed"
        ? "superAdminRequestAlreadyProcessed"
        : "superAdminRequestUpdateError";
      window.HRFeedback.showToast(translate(messageKey), { type: "error" });
    } finally {
      updatesInProgress.delete(request.mockId);
    }
  }

  function showLoading(root) {
    root.querySelector("[data-requests-status]").replaceChildren(
      window.HRFeedback.createLoadingState(translate("superAdminRequestsLoading"))
    );
    root.querySelector("[data-request-summary]").replaceChildren();
    root.querySelector("[data-request-count]").textContent = "";
    root.querySelector("[data-request-table]").replaceChildren();
  }

  function showError(root) {
    root.querySelector("[data-requests-status]").replaceChildren(
      window.HRFeedback.createAlert({
        type: "error",
        title: translate("superAdminRequestsErrorTitle"),
        message: translate("superAdminRequestsErrorText")
      })
    );
    root.querySelector("[data-request-summary]").replaceChildren();
    root.querySelector("[data-request-count]").textContent = "";
    root.querySelector("[data-request-table]").replaceChildren();
  }

  function clearStatus(root) {
    root.querySelector("[data-requests-status]").replaceChildren();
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

    if (currentOverview) renderSummary(activeRoot, currentOverview.summary);
    createFilterControls(activeRoot);
    renderResults(activeRoot);

    const detailsDialog = activeRoot.querySelector("[data-request-details]");
    if (selectedRequest && detailsDialog.open) {
      window.HRSuperAdminCompanies.renderDetails(detailsDialog, selectedRequest);
    }

  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", status: "" };
    currentOverview = null;
    selectedRequest = null;
    viewState = "loading";
    showLoading(root);

    const detailsDialog = root.querySelector("[data-request-details]");
    detailsDialog.addEventListener("close", () => {
      selectedRequest = null;
    });
    if (!languageListenerBound) {
      window.addEventListener("hr:languagechange", handleLanguageChange);
      languageListenerBound = true;
    }

    try {
      createFilterControls(root);
      await refreshOverview(root);
      if (root === activeRoot) viewState = "ready";
    } catch (error) {
      console.error("Could not load Super Admin company registration requests.", error);
      if (root !== activeRoot) return;
      viewState = "error";
      showError(root);
    }
  }

  return { mount };
})();
