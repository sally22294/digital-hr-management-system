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
  let rejectingRequest = null;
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
    const date = value.length === 10
      ? new Date(value + "T12:00:00")
      : new Date(value);
    if (Number.isNaN(date.getTime())) return translate("superAdminDateUnavailable");
    return new Intl.DateTimeFormat(currentLanguage(), { dateStyle: "medium" }).format(date);
  }

  function createStatusBadge(status) {
    if (!statusKeys[status]) throw new Error("Unsupported Super Admin request status: " + status);
    const badge = document.createElement("span");
    badge.className = "super-admin-status-chip super-admin-status-chip--" + status;
    badge.textContent = translate(statusKeys[status]);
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

  function createContactCell(request) {
    const contact = document.createElement("div");
    const name = document.createElement("span");
    const email = document.createElement("span");
    contact.className = "super-admin-companies__contact";
    name.textContent = request.contactPerson || translate("superAdminCompanyNotProvided");
    email.textContent = request.email || "";
    contact.append(name, email);
    return contact;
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
          key: "industryKey",
          label: translate("superAdminRequestsColumnIndustry"),
          sortable: true,
          sortValue: (request) => translate(request.industryKey),
          render: (request) => translate(request.industryKey)
        },
        {
          key: "contactPerson",
          label: translate("superAdminRequestsColumnContact"),
          render: (request) => createContactCell(request)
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
              onClick: () => openRejectionDialog(root, request)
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

  function renderRejectionDialog(root, request, value, showErrorMessage) {
    const dialog = root.querySelector("[data-request-reject-dialog]");
    const heading = document.createElement("h2");
    const description = document.createElement("p");
    const form = document.createElement("form");
    const field = window.HRFormFields.create({
      id: "super-admin-rejection-reason",
      name: "rejectionReason",
      type: "textarea",
      label: translate("superAdminRequestReasonLabel"),
      required: true,
      rows: 4,
      value,
      helpText: translate("superAdminRequestReasonHelp")
    });
    const textarea = field.querySelector("textarea");
    const error = document.createElement("p");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const confirm = document.createElement("button");

    heading.id = "super-admin-reject-heading";
    heading.textContent = translate("superAdminRequestRejectDialogTitle");
    description.id = "super-admin-reject-description";
    description.textContent = translate("superAdminRequestRejectDialogText")
      .replace("{company}", request.companyName);
    error.id = "super-admin-rejection-error";
    error.className = "super-admin-request-rejection-error";
    error.setAttribute("role", "alert");
    error.textContent = translate("superAdminRequestReasonRequired");
    error.hidden = !showErrorMessage;
    if (showErrorMessage) {
      textarea.setAttribute("aria-invalid", "true");
      textarea.setAttribute("aria-describedby", "super-admin-rejection-reason-help super-admin-rejection-error");
    }
    actions.className = "ui-dialog__actions";
    cancel.type = "button";
    cancel.className = "ui-button ui-button--secondary";
    cancel.textContent = translate("cancelLabel");
    cancel.addEventListener("click", () => dialog.close());
    confirm.type = "submit";
    confirm.className = "ui-button ui-button--primary";
    confirm.textContent = translate("superAdminRequestReject");
    form.noValidate = true;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const reason = textarea.value.trim();
      if (!reason) {
        textarea.setAttribute("aria-invalid", "true");
        textarea.setAttribute("aria-describedby", "super-admin-rejection-reason-help super-admin-rejection-error");
        error.hidden = false;
        textarea.focus();
        return;
      }
      dialog.close();
      processDecision(root, request, "rejected", reason);
    });
    textarea.addEventListener("input", () => {
      if (!textarea.value.trim()) return;
      textarea.removeAttribute("aria-invalid");
      textarea.setAttribute("aria-describedby", "super-admin-rejection-reason-help");
      error.hidden = true;
    });

    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.setAttribute("aria-describedby", description.id);
    form.append(field, error);
    actions.append(cancel, confirm);
    form.appendChild(actions);
    dialog.replaceChildren(heading, description, form);
  }

  function openRejectionDialog(root, request) {
    rejectingRequest = request;
    renderRejectionDialog(root, request, "", false);
    const dialog = root.querySelector("[data-request-reject-dialog]");
    dialog.showModal();
    dialog.querySelector("textarea").focus();
  }

  async function processDecision(root, request, status, reason) {
    if (updatesInProgress.has(request.mockId)) return;
    updatesInProgress.add(request.mockId);
    try {
      await window.HRSuperAdminCompaniesService.updateRequestStatus(
        request.mockId,
        status,
        reason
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

    const rejectionDialog = activeRoot.querySelector("[data-request-reject-dialog]");
    if (rejectingRequest && rejectionDialog.open) {
      const textarea = rejectionDialog.querySelector("textarea");
      const invalid = textarea.getAttribute("aria-invalid") === "true";
      renderRejectionDialog(activeRoot, rejectingRequest, textarea.value, invalid);
    }
  }

  async function mount(root) {
    if (!root) return;
    activeRoot = root;
    filters = { search: "", status: "" };
    currentOverview = null;
    selectedRequest = null;
    rejectingRequest = null;
    viewState = "loading";
    showLoading(root);

    const detailsDialog = root.querySelector("[data-request-details]");
    detailsDialog.addEventListener("close", () => {
      selectedRequest = null;
    });
    root.querySelector("[data-request-reject-dialog]").addEventListener("close", () => {
      rejectingRequest = null;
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
