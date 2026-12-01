window.HREmployerDashboard = (function () {
  const statisticDefinitions = [
    { key: "totalEmployees", labelKey: "employerStatTotalEmployees", icon: "people" },
    { key: "activeEmployees", labelKey: "employerStatActiveEmployees", icon: "check" },
    { key: "openVacancies", labelKey: "employerStatOpenVacancies", icon: "briefcase" },
    { key: "pendingApplications", labelKey: "employerStatPendingApplications", icon: "document" },
    { key: "pendingLeaveRequests", labelKey: "employerStatPendingLeaveRequests", icon: "calendar" }
  ];
  const quickAccessDefinitions = [
    { titleKey: "employerCompanyProfileNav", icon: "company", routeId: "employer-company-profile" },
    { titleKey: "employerCompanySettingsNav", icon: "settings", routeId: "employer-company-settings" },
    { titleKey: "employerDepartmentsNav", icon: "organization", routeId: "employer-departments" },
    { titleKey: "employerPositionsNav", icon: "organization", routeId: "employer-positions" },
    { titleKey: "employerBranchesNav", icon: "branch", routeId: "employer-branches" },
    { titleKey: "employerEmployeesNav", icon: "people", routeId: "employer-employees" },
    { titleKey: "employerWorkSchedulesNav", icon: "clock", routeId: "employer-work-schedules" },
    { titleKey: "employerAttendanceNav", icon: "check", routeId: "employer-attendance" },
    { titleKey: "employerEvaluationsNav", icon: "document", routeId: "employer-evaluations" },
    { titleKey: "employerShortfallsNav", icon: "clock", routeId: "employer-shortfalls" },
    { titleKey: "employerLeaveNav", icon: "calendar", routeId: "employer-leave" },
    { titleKey: "employerPayrollNav", icon: "payroll", routeId: "employer-payroll" },
    { titleKey: "employerContractsNav", icon: "document", routeId: "employer-contracts" },
    { titleKey: "employerAccessNav", icon: "settings", routeId: "employer-access" },
    { titleKey: "employerRecruitmentNav", icon: "briefcase", routeId: "employer-recruitment" },
    { titleKey: "employerProjectsNav", icon: "projects", routeId: "employer-projects" },
    { titleKey: "employerTrainingNav", icon: "training", routeId: "employer-training" },
    { titleKey: "employerNotificationsNav", icon: "document", routeId: "employer-notifications" },
    { titleKey: "employerAuditNav", icon: "settings", routeId: "employer-audit" }
  ];
  const iconPaths = {
    people: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7a4 4 0 0 1 0 8m2 3a4 4 0 0 1 3 4v2",
    check: "m5 12 4 4L19 6",
    briefcase: "M3 8h18v12H3zM8 8V5h8v3m-13 5h18m-11 0v2h4v-2",
    document: "M7 3h7l5 5v13H7zM14 3v6h5m-9 4h4m-4 4h7",
    calendar: "M4 6h16v15H4zM8 3v6m8-6v6M4 11h16",
    company: "M4 21V5h10v16m0-10h6v10M8 9h2m-2 4h2m-2 4h2m8 0h1",
    organization: "M12 3v5m-6 0h12M6 8v5m12-5v5M3 13h6v7H3zm12 0h6v7h-6z",
    branch: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    clock: "M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2m9-9h-2M5 12H3m15.36-6.36-1.42 1.42M7.06 16.94l-1.42 1.42m12.72 0-1.42-1.42M7.06 7.06 5.64 5.64",
    payroll: "M12 3v18m5-14a4 4 0 0 0-4-2H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6h-4a5 5 0 0 1-4-2",
    projects: "M4 4h7v7H4zm9 0h7v5h-7zm0 7h7v9h-7zm-9 2h7v7H4z",
    training: "M3 5.5A3.5 3.5 0 0 1 6.5 2H20v17H6.5A3.5 3.5 0 0 0 3 22zm0 0V22m5-15h8m-8 4h8"
  };
  const activityIcons = {
    employeeAdded: "people",
    leaveSubmitted: "calendar",
    applicationReceived: "document",
    vacancyPublished: "briefcase",
    auditEntry: "document"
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

  function formatNumber(value) {
    return new Intl.NumberFormat(currentLanguage()).format(value);
  }

  function formatDate(value, withTime) {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return translate("employerDateUnavailable");

    return new Intl.DateTimeFormat(currentLanguage(), withTime
      ? { dateStyle: "medium", timeStyle: "short" }
      : { dateStyle: "full" }
    ).format(date);
  }

  function createIcon(name) {
    if (!iconPaths[name]) throw new Error("Unsupported Employer dashboard icon: " + name);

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
    path.setAttribute("d", iconPaths[name]);
    svg.appendChild(path);
    return svg;
  }

  function updateCurrentDate(root) {
    const dateElement = root.querySelector("[data-employer-current-date]");
    if (!dateElement) return;

    const now = new Date();
    dateElement.dateTime = now.toISOString();
    dateElement.textContent = formatDate(now.toISOString(), false);
  }

  function renderStatistics(root, statistics) {
    const container = root.querySelector("[data-employer-statistics]");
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
      value.textContent = formatNumber(statistics[definition.key]);
      top.append(icon, label);
      card.append(top, value);
      return card;
    });

    container.replaceChildren(...cards);
  }

  function renderDepartments(root, workforce) {
    const container = root.querySelector("[data-employer-departments]");
    const total = workforce.departments.reduce((sum, department) => sum + department.count, 0);
    const rows = workforce.departments.map((department) => {
      const item = document.createElement("div");
      const heading = document.createElement("div");
      const label = document.createElement("span");
      const count = document.createElement("strong");
      const track = document.createElement("div");
      const bar = document.createElement("span");
      const percentage = total ? Math.round((department.count / total) * 100) : 0;

      item.className = "employer-department";
      heading.className = "employer-department__heading";
      label.textContent = translate(department.labelKey);
      count.textContent = formatNumber(department.count);
      heading.append(label, count);
      track.className = "employer-department__track";
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-label", translate(department.labelKey));
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", String(total));
      track.setAttribute("aria-valuenow", String(department.count));
      bar.className = "employer-department__bar";
      bar.style.width = percentage + "%";
      track.appendChild(bar);
      item.append(heading, track);
      return item;
    });

    container.replaceChildren(...rows);
  }

  function renderEmployeeStatuses(root, statuses) {
    const container = root.querySelector("[data-employer-statuses]");
    const items = statuses.map((status) => {
      const item = document.createElement("li");
      const marker = document.createElement("span");
      const label = document.createElement("span");
      const count = document.createElement("strong");

      item.className = "employer-status";
      marker.className = "employer-status__marker employer-status__marker--" + status.type;
      marker.setAttribute("aria-hidden", "true");
      label.textContent = translate(status.labelKey);
      count.textContent = formatNumber(status.count);
      item.append(marker, label, count);
      return item;
    });

    container.replaceChildren(...items);
  }

  function renderVacancies(root, vacancies) {
    const container = root.querySelector("[data-employer-vacancies]");
    if (!vacancies.length) {
      container.replaceChildren(window.HRFeedback.createEmptyState({
        title: translate("employerVacancyEmptyTitle"),
        description: translate("employerVacancyEmptyText")
      }));
      return;
    }

    const items = vacancies.map((vacancy) => {
      const item = document.createElement("article");
      const title = document.createElement("h3");
      const applications = document.createElement("p");
      const status = document.createElement("span");

      item.className = "employer-vacancy";
      title.textContent = vacancy.title;
      applications.className = "employer-vacancy__applications";
      applications.textContent = translate("employerVacancyApplications")
        .replace("{count}", formatNumber(vacancy.applicationCount));
      status.className = "super-admin-status-chip employer-vacancy__status employer-vacancy__status--" + vacancy.status;
      status.textContent = translate("employerVacancyStatus" + vacancy.status.charAt(0).toUpperCase() + vacancy.status.slice(1));
      item.append(title, applications, status);
      return item;
    });

    container.replaceChildren(...items);
  }

  function renderActivities(root, activities) {
    const container = root.querySelector("[data-employer-activities]");
    if (!activities.length) {
      container.replaceChildren(window.HRFeedback.createEmptyState({
        title: translate("employerActivityEmptyTitle"),
        description: translate("employerActivityEmptyText")
      }));
      return;
    }

    const items = activities.map((activity) => {
      const item = document.createElement("li");
      const icon = document.createElement("span");
      const details = document.createElement("div");
      const description = document.createElement("p");
      const time = document.createElement("time");

      item.className = "super-admin-activity";
      icon.className = "super-admin-icon super-admin-activity__icon";
      icon.appendChild(createIcon(activityIcons[activity.type]));
      description.className = "super-admin-activity__description";
      description.textContent = translate(activity.messageKey)
        .replace("{subject}", activity.subject || "");
      time.dateTime = activity.occurredAt;
      time.textContent = formatDate(activity.occurredAt, true);
      details.append(description, time);
      item.append(icon, details);
      return item;
    });

    container.replaceChildren(...items);
  }

  function renderQuickAccess(root) {
    const container = root.querySelector("[data-employer-quick-access]");
    const cards = quickAccessDefinitions.map((definition) => {
      const route = definition.routeId && window.HRRouteConfig.employerRoutes.find(
        (item) => item.id === definition.routeId
      );
      const card = document.createElement(route ? "a" : "article");
      const heading = document.createElement("div");
      const icon = document.createElement("span");
      const status = document.createElement("span");
      const title = document.createElement("h3");

      card.className = "super-admin-quick-card employer-module-card"
        + (route
          ? " employer-module-card--available super-admin-quick-card--available"
          : " super-admin-quick-card--upcoming");
      if (route) {
        card.href = route.hash;
      } else {
        card.setAttribute("aria-disabled", "true");
      }
      heading.className = "super-admin-quick-card__heading";
      icon.className = "super-admin-icon super-admin-quick-card__icon";
      icon.appendChild(createIcon(definition.icon));
      status.className = "super-admin-quick-card__status";
      status.textContent = translate(route ? "employerModuleAvailable" : "employerModuleComingSoon");
      title.textContent = translate(definition.titleKey);
      heading.append(icon, status);
      card.append(heading, title);
      return card;
    });

    container.replaceChildren(...cards);
  }

  function render(root, overview) {
    if (!root || !overview || !overview.company || !overview.statistics) {
      throw new Error("An Employer dashboard root and overview data are required.");
    }

    const companyName = root.querySelector("[data-employer-company-name]");
    if (!companyName) throw new Error("The Employer dashboard company name target is missing.");

    companyName.textContent = overview.company.name;
    updateCurrentDate(root);
    renderStatistics(root, overview.statistics);
    renderDepartments(root, overview.workforce);
    renderEmployeeStatuses(root, overview.workforce.statuses);
    renderVacancies(root, overview.vacancies);
    renderActivities(root, overview.activities);
    renderQuickAccess(root);

    const status = root.querySelector("[data-employer-dashboard-status]");
    if (status) {
      status.hidden = true;
      status.replaceChildren();
    }
  }

  function setLoading(root) {
    const status = root.querySelector("[data-employer-dashboard-status]");
    status.hidden = false;
    status.replaceChildren(window.HRFeedback.createLoadingState(translate("employerLoading")));
  }

  function setError(root) {
    const status = root.querySelector("[data-employer-dashboard-status]");
    status.hidden = false;
    status.replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("employerLoadErrorTitle"),
      message: translate("employerLoadErrorText")
    }));
  }

  function handleLanguageChange() {
    if (!activeRoot) return;
    updateCurrentDate(activeRoot);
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
    updateCurrentDate(root);
    setLoading(root);
    viewState = "loading";

    if (!languageListenerBound) {
      window.addEventListener("hr:languagechange", handleLanguageChange);
      languageListenerBound = true;
    }

    try {
      const overview = await window.HREmployerDashboardService.getDashboardOverview();
      if (root !== activeRoot) return;
      currentOverview = overview;
      viewState = "ready";
      render(root, overview);
    } catch (error) {
      console.error("Could not load Employer dashboard presentation data.", error);
      if (root !== activeRoot) return;
      currentOverview = null;
      viewState = "error";
      setError(root);
    }
  }

  return { mount, render };
})();
