window.HRRouter = (function () {
  const config = window.HRRouteConfig;
  let currentRoute;

  function getRoute() {
    const hash = window.location.hash;
    return (config.superAdminRequestsRoute.hash === hash && config.superAdminRequestsRoute)
      || config.platformRoutes.find((route) => route.hash === hash)
      || config.employerRoutes.find((route) => route.hash === hash)
      || config.employeeRoutes.find((route) => route.hash === hash)
      || config.jobSeekerRoutes.find((route) => route.hash === hash)
      || config.portals.find((portal) => portal.hash === hash)
      || config.portals.find((portal) => portal.id === config.defaultPortal);
  }

  function translate(key) {
    return window.HRLocalization
      ? window.HRLocalization.translate(key)
      : key;
  }

  function updateDocumentTitle() {
    if (!currentRoute) return;
    const titleKey = currentRoute.documentTitleKey || currentRoute.pageTitleKey;
    document.title = translate(titleKey) + " | " + translate("appName");
  }

  function renderAccessDenied() {
    const main = document.getElementById("mainContent");
    if (!main) return;

    currentRoute = null;
    window.HRAppShell.setActivePortal("");
    window.HRAppShell.setPageTitle("superAdminAccessDeniedTitle");
    document.title = translate("superAdminAccessDeniedTitle") + " | " + translate("appName");

    const state = document.createElement("section");
    const title = document.createElement("h1");
    const message = document.createElement("p");
    state.className = "ui-empty-state";
    state.setAttribute("role", "alert");
    state.dataset.accessDenied = "";
    title.dataset.i18n = "superAdminAccessDeniedTitle";
    title.textContent = translate("superAdminAccessDeniedTitle");
    message.dataset.i18n = "superAdminAccessDeniedMessage";
    message.textContent = translate("superAdminAccessDeniedMessage");
    state.append(title, message);
    main.replaceChildren(state);
  }

  function renderNavigation() {
    const navigation = document.getElementById("portalNavigation");
    if (navigation && navigation.parentNode) {
      navigation.parentNode.replaceChild(navigation.cloneNode(true), navigation);
    }

    window.HRAppShell.renderNavigation(
      config.portals,
      config.publicWebsiteLink,
      config.superAdminRequestsRoute,
      config.employerRoutes,
      config.employeeRoutes,
      config.jobSeekerRoutes,
      config.platformRoutes
    );
    if (window.HRLocalization) {
      window.HRLocalization.apply(window.HRLocalization.getLanguage(), false);
    }
    window.HRAppShell.bindNavigation();
    if (currentRoute) {
      window.HRAppShell.setActivePortal(currentRoute.id, currentRoute.parentId);
    }
  }

  function render() {
    const main = document.getElementById("mainContent");
    const template = document.getElementById("dashboardTemplate");
    const route = getRoute();

    if (
      route.access === "super-admin"
      && (!window.HRAccessControl || !window.HRAccessControl.canAccessRoute(route))
    ) {
      renderAccessDenied();
      return;
    }

    if (
      window.location.hash
      && !config.portals.some((portal) => portal.hash === window.location.hash)
      && config.superAdminRequestsRoute.hash !== window.location.hash
      && !config.platformRoutes.some((route) => route.hash === window.location.hash)
      && !config.employerRoutes.some((route) => route.hash === window.location.hash)
      && !config.employeeRoutes.some((route) => route.hash === window.location.hash)
      && !config.jobSeekerRoutes.some((route) => route.hash === window.location.hash)
    ) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search + route.hash);
    }

    if (currentRoute && currentRoute.id === route.id) {
      updateDocumentTitle();
      return;
    }

    if (currentRoute) {
      const routeChangeEvent = new CustomEvent("hr:before-route-change", {
        cancelable: true,
        detail: { from: currentRoute, to: route }
      });
      window.dispatchEvent(routeChangeEvent);
      if (routeChangeEvent.defaultPrevented) {
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search + currentRoute.hash
        );
        return;
      }
    }

    currentRoute = route;

    window.HRAppShell.setActivePortal(currentRoute.id, currentRoute.parentId);
    window.HRAppShell.setPageTitle(currentRoute.pageTitleKey);
    updateDocumentTitle();

    main.replaceChildren(
      window.HRBreadcrumbs.create([
        { labelKey: "homeLabel", href: config.portals[0].hash, label: translate("homeLabel") },
        { labelKey: currentRoute.pageTitleKey, label: translate(currentRoute.pageTitleKey) }
      ])
    );

    if (currentRoute.type === "dashboard" && template) {
      main.appendChild(template.content.cloneNode(true));
    } else if (currentRoute.type === "database-module") {
      const databaseTemplate = document.getElementById("databaseModuleTemplate");
      main.append(
        window.HRPageHeader.create({
          eyebrowKey: currentRoute.parentId === "employer" ? "employerWorkspaceEyebrow" : "superAdminSectionEyebrow",
          eyebrow: translate(currentRoute.parentId === "employer" ? "employerWorkspaceEyebrow" : "superAdminSectionEyebrow"),
          titleKey: currentRoute.pageTitleKey,
          title: translate(currentRoute.pageTitleKey),
          descriptionKey: currentRoute.descriptionKey,
          description: translate(currentRoute.descriptionKey)
        })
      );
      if (databaseTemplate) main.appendChild(databaseTemplate.content.cloneNode(true));
    } else if (currentRoute.type === "employer-dashboard") {
      const employerTemplate = document.getElementById("employerDashboardTemplate");
      if (employerTemplate) main.appendChild(employerTemplate.content.cloneNode(true));
    } else if (currentRoute.type === "employee-portal") {
      main.append(
        window.HRPageHeader.create({
          eyebrowKey: "employeePortalEyebrow",
          eyebrow: translate("employeePortalEyebrow"),
          titleKey: currentRoute.pageTitleKey,
          title: translate(currentRoute.pageTitleKey),
          descriptionKey: currentRoute.descriptionKey,
          description: translate(currentRoute.descriptionKey)
        })
      );
      const employeeTemplate = document.getElementById("employeePortalTemplate");
      if (employeeTemplate) main.appendChild(employeeTemplate.content.cloneNode(true));
    } else if (
      currentRoute.type === "job-seeker-dashboard"
      || currentRoute.type === "job-seeker-profile"
      || currentRoute.type === "job-seeker-applications"
      || currentRoute.type === "job-seeker-cv"
      || currentRoute.type === "job-seeker-saved-jobs"
    ) {
      const templateIds = {
        "job-seeker-dashboard": "jobSeekerDashboardTemplate",
        "job-seeker-profile": "jobSeekerProfileTemplate",
        "job-seeker-applications": "jobSeekerApplicationsTemplate",
        "job-seeker-cv": "jobSeekerCvTemplate",
        "job-seeker-saved-jobs": "jobSeekerSavedJobsTemplate"
      };
      const pageTemplate = document.getElementById(templateIds[currentRoute.type]);
      main.append(
        window.HRPageHeader.create({
          eyebrowKey: "jobSeekerPortalTagline",
          eyebrow: translate("jobSeekerPortalTagline"),
          titleKey: currentRoute.pageTitleKey,
          title: translate(currentRoute.pageTitleKey),
          descriptionKey: currentRoute.descriptionKey,
          description: translate(currentRoute.descriptionKey)
        })
      );
      if (pageTemplate) main.appendChild(pageTemplate.content.cloneNode(true));
    } else if (currentRoute.type === "companies" || currentRoute.type === "requests") {
      const pageTemplate = document.getElementById(
        currentRoute.type === "companies" ? "companiesTemplate" : "requestsTemplate"
      );
      main.append(
        window.HRPageHeader.create({
          eyebrowKey: "superAdminSectionEyebrow",
          eyebrow: translate("superAdminSectionEyebrow"),
          titleKey: currentRoute.pageTitleKey,
          title: translate(currentRoute.pageTitleKey),
          descriptionKey: currentRoute.descriptionKey,
          description: translate(currentRoute.descriptionKey)
        })
      );
      if (pageTemplate) main.appendChild(pageTemplate.content.cloneNode(true));
    } else if (
      currentRoute.type === "employer-profile"
      || currentRoute.type === "employer-settings"
      || currentRoute.type === "employer-departments"
      || currentRoute.type === "employer-positions"
      || currentRoute.type === "employer-branches"
      || currentRoute.type === "employer-employees"
      || currentRoute.type === "employer-work-schedules"
      || currentRoute.type === "employer-attendance"
      || currentRoute.type === "employer-evaluations"
      || currentRoute.type === "employer-leave"
      || currentRoute.type === "employer-payroll"
    ) {
      const templateIds = {
        "employer-profile": "employerCompanyProfileTemplate",
        "employer-settings": "employerCompanySettingsTemplate",
        "employer-departments": "employerDepartmentsTemplate",
        "employer-positions": "employerPositionsTemplate",
        "employer-branches": "employerBranchesTemplate",
        "employer-employees": "employerEmployeesTemplate",
        "employer-work-schedules": "employerWorkSchedulesTemplate",
        "employer-attendance": "employerAttendanceTemplate",
        "employer-evaluations": "employerEvaluationsTemplate",
        "employer-leave": "employerLeaveTemplate",
        "employer-payroll": "employerPayrollTemplate"
      };
      const pageTemplate = document.getElementById(templateIds[currentRoute.type]);
      main.append(
        window.HRPageHeader.create({
          eyebrowKey: "employerWorkspaceEyebrow",
          eyebrow: translate("employerWorkspaceEyebrow"),
          titleKey: currentRoute.pageTitleKey,
          title: translate(currentRoute.pageTitleKey),
          descriptionKey: currentRoute.descriptionKey,
          description: translate(currentRoute.descriptionKey)
        })
      );
      if (pageTemplate) main.appendChild(pageTemplate.content.cloneNode(true));
    } else {
      main.append(
        window.HRPageHeader.create({
          eyebrowKey: "portalWorkspace",
          eyebrow: translate("portalWorkspace"),
          titleKey: currentRoute.pageTitleKey,
          title: translate(currentRoute.pageTitleKey),
          descriptionKey: currentRoute.descriptionKey,
          description: translate(currentRoute.descriptionKey)
        }),
        window.HRFeedback.createEmptyState({
          title: translate("portalPlaceholderTitle"),
          titleKey: "portalPlaceholderTitle",
          description: translate("portalPlaceholderDetail"),
          descriptionKey: "portalPlaceholderDetail",
          icon: "—"
        })
      );
    }

    if (window.HRLocalization) {
      window.HRLocalization.apply(window.HRLocalization.getLanguage(), false);
    }

    if (currentRoute.type === "dashboard" && window.HRSuperAdminDashboard) {
      window.HRSuperAdminDashboard.mount(
        main.querySelector("[data-super-admin-dashboard]")
      );
    } else if (currentRoute.type === "employer-dashboard" && window.HREmployerDashboard) {
      window.HREmployerDashboard.mount(
        main.querySelector("[data-employer-dashboard]")
      );
    } else if (currentRoute.type === "companies" && window.HRSuperAdminCompanies) {
      window.HRSuperAdminCompanies.mount(
        main.querySelector("[data-super-admin-companies]")
      );
    } else if (currentRoute.type === "requests" && window.HRSuperAdminRequests) {
      window.HRSuperAdminRequests.mount(
        main.querySelector("[data-super-admin-requests-page]")
      );
    } else if (currentRoute.type === "employer-profile" && window.HREmployerCompanyProfile) {
      window.HREmployerCompanyProfile.mount(main.querySelector("[data-employer-company-profile]"));
    } else if (currentRoute.type === "employer-settings" && window.HREmployerCompanySettings) {
      window.HREmployerCompanySettings.mount(main.querySelector("[data-employer-company-settings]"));
    } else if (currentRoute.type === "employer-departments" && window.HREmployerDepartments) {
      window.HREmployerDepartments.mount(main.querySelector("[data-employer-departments-page]"));
    } else if (currentRoute.type === "employer-positions" && window.HREmployerPositions) {
      window.HREmployerPositions.mount(main.querySelector("[data-employer-positions-page]"));
    } else if (currentRoute.type === "employer-branches" && window.HREmployerBranches) {
      window.HREmployerBranches.mount(main.querySelector("[data-employer-branches-page]"));
    } else if (currentRoute.type === "employer-employees" && window.HREmployerEmployees) {
      window.HREmployerEmployees.mount(main.querySelector("[data-employer-employees-page]"));
    } else if (currentRoute.type === "employer-work-schedules" && window.HREmployerWorkSchedules) {
      window.HREmployerWorkSchedules.mount(main.querySelector("[data-employer-work-schedules-page]"));
    } else if (currentRoute.type === "employer-attendance" && window.HREmployerAttendance) {
      window.HREmployerAttendance.mount(main.querySelector("[data-employer-attendance-page]"));
    } else if (currentRoute.type === "employer-evaluations" && window.HREmployerEvaluations) {
      window.HREmployerEvaluations.mount(main.querySelector("[data-employer-evaluations-page]"));
    } else if (currentRoute.type === "employer-leave" && window.HREmployerLeave) {
      window.HREmployerLeave.mount(main.querySelector("[data-employer-leave-page]"));
    } else if (currentRoute.type === "employer-payroll" && window.HREmployerPayroll) {
      window.HREmployerPayroll.mount(main.querySelector("[data-employer-payroll-page]"));
    } else if (currentRoute.type === "job-seeker-dashboard" && window.HRJobSeekerDashboard) {
      window.HRJobSeekerDashboard.mount(main.querySelector("[data-job-seeker-dashboard]"));
    } else if (currentRoute.type === "job-seeker-profile" && window.HRJobSeekerProfile) {
      window.HRJobSeekerProfile.mount(main.querySelector("[data-job-seeker-profile]"));
    } else if (currentRoute.type === "job-seeker-applications" && window.HRJobSeekerApplications) {
      window.HRJobSeekerApplications.mount(main.querySelector('[data-job-seeker-page="applications"]'));
    } else if (currentRoute.type === "job-seeker-cv" && window.HRJobSeekerCv) {
      window.HRJobSeekerCv.mount(main.querySelector("[data-job-seeker-cv]"));
    } else if (currentRoute.type === "job-seeker-saved-jobs" && window.HRJobSeekerSavedJobs) {
      window.HRJobSeekerSavedJobs.mount(main.querySelector("[data-job-seeker-saved-jobs]"));
    } else if (currentRoute.type === "employee-portal" && window.HREmployeePortal) {
      window.HREmployeePortal.mount(
        main.querySelector("[data-employee-portal]"),
        currentRoute
      );
    } else if (currentRoute.type === "database-module" && window.HRDatabaseModule) {
      window.HRDatabaseModule.mount(main.querySelector("[data-database-module]"), currentRoute);
    }

    updateDocumentTitle();
    window.scrollTo(0, 0);
  }

  function start() {
    renderNavigation();
    if (window.HRAppShell.bindAccountMenu) {
      window.HRAppShell.bindAccountMenu();
    }

    if (!window.location.hash) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search + getRoute().hash
      );
    }

    window.addEventListener("hashchange", render);
    window.addEventListener("hr:authchange", () => {
      renderNavigation();
      render();
    });
    render();
  }

  return {
    start,
    render,
    updateDocumentTitle,
    getCurrentRoute() {
      return currentRoute;
    }
  };
})();
