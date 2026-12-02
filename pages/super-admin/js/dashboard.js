window.HRSuperAdminDashboard = (function () {
  const statisticDefinitions = [
    { key: "totalCompanies", labelKey: "superAdminStatTotalCompanies", icon: "building" },
    { key: "approvedCompanies", labelKey: "superAdminStatApprovedCompanies", icon: "check" },
    { key: "pendingCompanyRequests", labelKey: "superAdminStatPendingRequests", icon: "clock" },
    { key: "rejectedCompanies", labelKey: "superAdminStatRejectedCompanies", icon: "close" },
    { key: "publishedVacancies", labelKey: "superAdminStatPublishedVacancies", icon: "briefcase" },
    { key: "jobSeekers", labelKey: "superAdminStatJobSeekers", icon: "people" },
    { key: "subscriptionPlans", labelKey: "superAdminStatSubscriptionPlans", icon: "settings" },
    { key: "companySubscriptions", labelKey: "superAdminStatCompanySubscriptions", icon: "briefcase" },
    { key: "subscriptionInvoices", labelKey: "superAdminStatSubscriptionInvoices", icon: "briefcase" },
    { key: "platformUsers", labelKey: "superAdminStatPlatformUsers", icon: "people" }
  ];

  const quickAccessDefinitions = [
    { titleKey: "superAdminWelcomeHeading", descriptionKey: "superAdminDashboardText", icon: "dashboard", href: "#dashboard" },
    { titleKey: "superAdminCompaniesTitle", descriptionKey: "superAdminCompaniesDescription", icon: "building", href: "#companies" },
    { titleKey: "superAdminRequestsPageTitle", descriptionKey: "superAdminRequestsPageDescription", icon: "clock", href: "#registration-requests" },
    { titleKey: "platformSubscriptionsTitle", descriptionKey: "platformSubscriptionsDescription", icon: "briefcase", routeId: "super-admin-subscriptions" },
    { titleKey: "platformInvoicesTitle", descriptionKey: "platformInvoicesDescription", icon: "briefcase", routeId: "super-admin-invoices" },
    { titleKey: "platformUsersTitle", descriptionKey: "platformUsersDescription", icon: "people", routeId: "super-admin-platform-users" },
    { titleKey: "platformAuditTitle", descriptionKey: "platformAuditDescription", icon: "key", routeId: "super-admin-platform-audit" },
    { titleKey: "platformUsageTitle", descriptionKey: "platformUsageDescription", icon: "company", routeId: "super-admin-company-usage" }
  ];

  const iconPaths = {
    building: "M3 21h18M5 21V7l7-4 7 4v14M9 10h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1",
    check: "m5 12 4 4L19 6",
    clock: "M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    close: "m6 6 12 12M18 6 6 18",
    briefcase: "M3 8h18v12H3zM8 8V5h8v3m-13 5h18m-11 0v2h4v-2",
    people: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7a4 4 0 0 1 0 8m2 3a4 4 0 0 1 3 4v2",
    company: "M4 21V5h10v16m0-10h6v10M8 9h2m-2 4h2m-2 4h2m8 0h1",
    dashboard: "M4 4h7v7H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 13h7v7H4z",
    key: "M14 7a5 5 0 1 1-9 3 5 5 0 0 1 9-3Zm0 0 7 0v4h-3v3h-3v-3h-2",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2m9-9h-2M5 12H3m15.36-6.36-1.42 1.42M7.06 16.94l-1.42 1.42m12.72 0-1.42-1.42M7.06 7.06 5.64 5.64"
  };
  const activityIcons = {
    company: "building",
    approval: "check",
    vacancy: "briefcase",
    candidate: "people"
  };

  let activeRoot = null;
  let currentOverview = null;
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

  function formatDate(value, withTime) {
    if (typeof value !== "string" || !value) return translate("superAdminDateUnavailable");
    const date = value.length === 10
      ? new Date(value + "T12:00:00")
      : new Date(value);

    if (Number.isNaN(date.getTime())) return translate("superAdminDateUnavailable");

    const options = withTime
      ? { dateStyle: "medium", timeStyle: "short" }
      : { dateStyle: "medium" };

    return new Intl.DateTimeFormat(currentLanguage(), options).format(date);
  }

  function createIcon(name, className) {
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    const path = document.createElementNS(namespace, "path");

    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    if (className) svg.setAttribute("class", className);
    if (!iconPaths[name]) throw new Error("Unsupported Super Admin dashboard icon: " + name);
    path.setAttribute("d", iconPaths[name]);
    svg.appendChild(path);
    return svg;
  }

  function updateCurrentDate(root) {
    const dateElement = root.querySelector("[data-super-admin-current-date]");
    if (!dateElement) return;

    const now = new Date();
    dateElement.dateTime = now.toISOString();
    dateElement.textContent = new Intl.DateTimeFormat(currentLanguage(), {
      dateStyle: "full"
    }).format(now);
  }

  function renderStatistics(root, statistics) {
    const container = root.querySelector("[data-super-admin-statistics]");
    const numberFormatter = new Intl.NumberFormat(currentLanguage());
    const cards = statisticDefinitions.map((definition) => {
      const card = document.createElement("article");
      const top = document.createElement("div");
      const icon = document.createElement("span");
      const label = document.createElement("h3");
      const value = document.createElement("p");

      card.className = "super-admin-stat-card";
      top.className = "super-admin-stat-card__top";
      icon.className = "super-admin-icon super-admin-stat-card__icon";
      icon.appendChild(createIcon(definition.icon));
      label.className = "super-admin-stat-card__label";
      label.textContent = translate(definition.labelKey);
      value.className = "super-admin-stat-card__value";
      value.textContent = numberFormatter.format(statistics[definition.key]);
      top.append(icon, label);
      card.append(top, value);
      return card;
    });

    container.replaceChildren(...cards);
  }

  function createListEmptyState(titleKey, descriptionKey) {
    const item = document.createElement("li");
    item.className = "super-admin-list-empty";
    item.appendChild(window.HRFeedback.createEmptyState({
      icon: "-",
      title: translate(titleKey),
      description: translate(descriptionKey)
    }));
    return item;
  }

  function createLoadingItem() {
    const item = document.createElement("li");
    item.className = "super-admin-list-loading";
    item.appendChild(window.HRFeedback.createLoadingState(translate("superAdminLoading")));
    return item;
  }

  function renderCompanyRequests(root, requests) {
    const container = root.querySelector("[data-super-admin-requests]");

    if (!requests.length) {
      container.replaceChildren(createListEmptyState(
        "superAdminRequestsEmptyTitle",
        "superAdminRequestsEmptyText"
      ));
      return;
    }

    const statusKeys = {
      pending: "superAdminStatusPending",
      approved: "superAdminStatusApproved",
      rejected: "superAdminStatusRejected"
    };

    const rows = requests.map((request) => {
      const item = document.createElement("li");
      const details = document.createElement("div");
      const title = document.createElement("h3");
      const metadata = document.createElement("div");
      const email = document.createElement("span");
      const submitted = document.createElement("time");
      const status = document.createElement("span");
      const action = document.createElement("button");

      item.className = "super-admin-request";
      details.className = "super-admin-request__details";
      title.className = "super-admin-request__name";
      title.textContent = request.companyName;
      metadata.className = "super-admin-request__metadata";
      email.textContent = request.email || translate("superAdminCompanyEmailUnavailable");
      submitted.dateTime = request.submittedAt;
      submitted.textContent = translate("superAdminSubmittedPrefix") + " " + formatDate(request.submittedAt, false);
      metadata.append(email, submitted);
      details.append(title, metadata);
      const normalizedStatus = String(request.status || "unknown").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
      status.className = "super-admin-status-chip super-admin-status-chip--" + normalizedStatus;
      status.textContent = statusKeys[request.status]
        ? translate(statusKeys[request.status])
        : String(request.status || translate("jobSeekerStatusUnavailable"));
      action.type = "button";
      action.className = "ui-button ui-button--text super-admin-request__action";
      action.textContent = translate("superAdminReviewRequests");
      action.addEventListener("click", () => {
        window.location.hash = "#registration-requests";
      });
      item.append(details, status, action);
      return item;
    });

    container.replaceChildren(...rows);
  }

  function renderActivities(root, activities) {
    const container = root.querySelector("[data-super-admin-activities]");

    if (!activities.length) {
      container.replaceChildren(createListEmptyState(
        "superAdminActivityEmptyTitle",
        "superAdminActivityEmptyText"
      ));
      return;
    }

    const items = activities.map((activity) => {
      const item = document.createElement("li");
      const icon = document.createElement("span");
      const details = document.createElement("div");
      const description = document.createElement("p");
      const time = document.createElement("time");
      let message = translate(activity.messageKey);

      if (activity.subject) message = message.replace("{subject}", activity.subject);
      item.className = "super-admin-activity";
      icon.className = "super-admin-icon super-admin-activity__icon super-admin-activity__icon--" + activity.type;
      icon.appendChild(createIcon(activityIcons[activity.type]));
      description.className = "super-admin-activity__description";
      description.textContent = message;
      time.dateTime = activity.occurredAt;
      time.textContent = formatDate(activity.occurredAt, true);
      details.append(description, time);
      item.append(icon, details);
      return item;
    });

    container.replaceChildren(...items);
  }

  function renderQuickAccess(root) {
    const container = root.querySelector("[data-super-admin-quick-access]");
    if (!container) return;

    const cards = quickAccessDefinitions.map((definition) => {
      const route = definition.routeId && window.HRRouteConfig.platformRoutes.find(
        (item) => item.id === definition.routeId
      );
      const href = definition.href || (route && route.hash);
      const card = document.createElement("a");
      const heading = document.createElement("div");
      const icon = document.createElement("span");
      const title = document.createElement("h3");
      const description = document.createElement("p");
      const status = document.createElement("span");

      card.className = "super-admin-quick-card";
      card.href = href;
      card.classList.add("super-admin-quick-card--available");

      heading.className = "super-admin-quick-card__heading";
      icon.className = "super-admin-icon super-admin-quick-card__icon";
      icon.appendChild(createIcon(definition.icon));
      title.textContent = translate(definition.titleKey);
      description.textContent = translate(definition.descriptionKey);
      status.className = "super-admin-quick-card__status";
      status.textContent = translate("superAdminAvailable");
      heading.append(icon, status);
      card.append(heading, title, description);
      return card;
    });

    container.replaceChildren(...cards);
  }

  function setLoading(root) {
    const statistics = root.querySelector("[data-super-admin-statistics]");
    const requests = root.querySelector("[data-super-admin-requests]");
    const activities = root.querySelector("[data-super-admin-activities]");
    const loading = window.HRFeedback.createLoadingState(translate("superAdminLoading"));
    statistics.replaceChildren(loading.cloneNode(true));
    requests.replaceChildren(createLoadingItem());
    activities.replaceChildren(createLoadingItem());
  }

  function setError(root) {
    const status = root.querySelector("[data-super-admin-status]");
    const alert = window.HRFeedback.createAlert({
      type: "error",
      title: translate("superAdminLoadErrorTitle"),
      message: translate("superAdminLoadErrorText")
    });
    status.hidden = false;
    status.replaceChildren(alert);

    const statistics = root.querySelector("[data-super-admin-statistics]");
    statistics.replaceChildren(window.HRFeedback.createEmptyState({
      title: translate("superAdminLoadErrorTitle"),
      description: translate("superAdminLoadErrorText")
    }));
    root.querySelector("[data-super-admin-requests]").replaceChildren(
      createListEmptyState("superAdminLoadErrorTitle", "superAdminLoadErrorText")
    );
    root.querySelector("[data-super-admin-activities]").replaceChildren(
      createListEmptyState("superAdminLoadErrorTitle", "superAdminLoadErrorText")
    );
  }

  function render(root, overview) {
    if (!root || !overview || !overview.statistics) {
      throw new Error("A Super Admin dashboard root and overview data are required.");
    }
    if (
      statisticDefinitions.some((definition) => {
        return !Number.isSafeInteger(overview.statistics[definition.key]) || overview.statistics[definition.key] < 0;
      }) ||
      !Array.isArray(overview.companyRequests) ||
      !Array.isArray(overview.activities)
    ) {
      throw new Error("Super Admin dashboard overview data is incomplete.");
    }

    updateCurrentDate(root);
    renderStatistics(root, overview.statistics);
    renderCompanyRequests(root, overview.companyRequests);
    renderActivities(root, overview.activities);
    renderQuickAccess(root);
    const status = root.querySelector("[data-super-admin-status]");
    if (status) {
      status.hidden = true;
      status.replaceChildren();
    }
  }

  function bindControls(root) {
    const viewRequestsButton = root.querySelector("[data-super-admin-view-requests]");
    if (viewRequestsButton && viewRequestsButton.dataset.bound !== "true") {
      viewRequestsButton.addEventListener("click", () => {
        window.location.hash = "#registration-requests";
      });
      viewRequestsButton.dataset.bound = "true";
    }
  }

  function handleLanguageChange() {
    if (!activeRoot) return;
    updateCurrentDate(activeRoot);
    renderQuickAccess(activeRoot);
    if (viewState === "ready" && currentOverview) {
      render(activeRoot, currentOverview);
    } else if (viewState === "loading") {
      setLoading(activeRoot);
    } else if (viewState === "error") {
      setError(activeRoot);
    }
  }

  async function mount(root) {
    if (!root) return;

    activeRoot = root;
    bindControls(root);
    updateCurrentDate(root);
    renderQuickAccess(root);
    setLoading(root);
    viewState = "loading";

    if (!languageListenerBound) {
      window.addEventListener("hr:languagechange", handleLanguageChange);
      languageListenerBound = true;
    }

    try {
      const overview = await window.HRSuperAdminService.getDashboardOverview();
      if (root !== activeRoot) return;
      currentOverview = overview;
      viewState = "ready";
      render(root, overview);
    } catch (error) {
      console.error("Could not load Super Admin dashboard presentation data.", error);
      if (root !== activeRoot) return;
      currentOverview = null;
      viewState = "error";
      setError(root);
    }
  }

  return { mount, render };
})();
