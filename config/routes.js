window.HRRouteConfig = Object.freeze({
  defaultPortal: "super-admin",
  publicWebsiteLink: {
    id: "public-website",
    href: "./index.html",
    navigationKey: "publicWebsite",
    number: "05"
  },
  superAdminRequestsRoute: {
    id: "super-admin-requests",
    parentId: "super-admin",
    hash: "#registration-requests",
    navigationKey: "superAdminRequestsNav",
    pageTitleKey: "superAdminRequestsPageTitle",
    descriptionKey: "superAdminRequestsPageDescription",
    marker: "•",
    type: "requests"
  },
  employerRoutes: [
    {
      id: "employer-company-profile",
      parentId: "employer",
      hash: "#employer-profile",
      navigationKey: "employerCompanyProfileNav",
      pageTitleKey: "employerCompanyProfileTitle",
      descriptionKey: "employerCompanyProfileDescription",
      marker: "•",
      type: "employer-profile"
    },
    {
      id: "employer-company-settings",
      parentId: "employer",
      hash: "#employer-settings",
      navigationKey: "employerCompanySettingsNav",
      pageTitleKey: "employerCompanySettingsTitle",
      descriptionKey: "employerCompanySettingsDescription",
      marker: "•",
      type: "employer-settings"
    },
    {
      id: "employer-departments",
      parentId: "employer",
      hash: "#employer-departments",
      navigationKey: "employerDepartmentsNav",
      pageTitleKey: "employerDepartmentsTitle",
      descriptionKey: "employerDepartmentsDescription",
      marker: "•",
      type: "employer-departments"
    },
    {
      id: "employer-positions",
      parentId: "employer",
      hash: "#employer-positions",
      navigationKey: "employerPositionsNav",
      pageTitleKey: "employerPositionsTitle",
      descriptionKey: "employerPositionsDescription",
      marker: "•",
      type: "employer-positions"
    },
    {
      id: "employer-branches",
      parentId: "employer",
      hash: "#employer-branches",
      navigationKey: "employerBranchesNav",
      pageTitleKey: "employerBranchesTitle",
      descriptionKey: "employerBranchesDescription",
      marker: "•",
      type: "employer-branches"
    },
    {
      id: "employer-employees",
      parentId: "employer",
      hash: "#employer-employees",
      navigationKey: "employerEmployeesNav",
      pageTitleKey: "employerEmployeesTitle",
      descriptionKey: "employerEmployeesDescription",
      marker: "•",
      type: "employer-employees"
    },
    {
      id: "employer-work-schedules",
      parentId: "employer",
      hash: "#employer-work-schedules",
      navigationKey: "employerWorkSchedulesNav",
      pageTitleKey: "employerWorkSchedulesTitle",
      descriptionKey: "employerWorkSchedulesDescription",
      marker: "•",
      type: "employer-work-schedules"
    },
    {
      id: "employer-attendance",
      parentId: "employer",
      hash: "#employer-attendance",
      navigationKey: "employerAttendanceNav",
      pageTitleKey: "employerAttendanceTitle",
      descriptionKey: "employerAttendanceDescription",
      marker: "•",
      type: "employer-attendance"
    },
    {
      id: "employer-evaluations",
      parentId: "employer",
      hash: "#employer-evaluations",
      navigationKey: "employerEvaluationsNav",
      pageTitleKey: "employerEvaluationsTitle",
      descriptionKey: "employerEvaluationsDescription",
      marker: "•",
      type: "employer-evaluations"
    },
    {
      id: "employer-leave",
      parentId: "employer",
      hash: "#employer-leave",
      navigationKey: "employerLeaveNav",
      pageTitleKey: "employerLeaveTitle",
      descriptionKey: "employerLeaveDescription",
      marker: "•",
      type: "employer-leave"
    },
    {
      id: "employer-payroll",
      parentId: "employer",
      hash: "#employer-payroll",
      navigationKey: "employerPayrollNav",
      pageTitleKey: "employerPayrollTitle",
      descriptionKey: "employerPayrollDescription",
      marker: "•",
      type: "employer-payroll"
    }
  ],
  jobSeekerRoutes: [
    {
      id: "job-seeker-dashboard",
      parentId: "job-seeker",
      hash: "#job-seeker",
      navigationKey: "jobSeekerDashboardNav",
      pageTitleKey: "jobSeekerDashboardPageTitle",
      descriptionKey: "jobSeekerDashboardDescription",
      marker: "•",
      type: "job-seeker-dashboard"
    },
    {
      id: "job-seeker-profile",
      parentId: "job-seeker",
      hash: "#job-seeker-profile",
      navigationKey: "jobSeekerProfileNav",
      pageTitleKey: "jobSeekerProfileTitle",
      descriptionKey: "jobSeekerProfileDescription",
      marker: "•",
      type: "job-seeker-profile"
    },
    {
      id: "job-seeker-applications",
      parentId: "job-seeker",
      hash: "#job-seeker-applications",
      navigationKey: "jobSeekerApplicationsNav",
      pageTitleKey: "jobSeekerApplicationsPageTitle",
      descriptionKey: "jobSeekerApplicationsIntro",
      marker: "•",
      type: "job-seeker-applications"
    },
    {
      id: "job-seeker-cv",
      parentId: "job-seeker",
      hash: "#job-seeker-cv",
      navigationKey: "jobSeekerCvNav",
      pageTitleKey: "jobSeekerCvPageTitle",
      descriptionKey: "jobSeekerCvPageIntro",
      marker: "•",
      type: "job-seeker-cv"
    },
    {
      id: "job-seeker-saved-jobs",
      parentId: "job-seeker",
      hash: "#job-seeker-saved-jobs",
      navigationKey: "jobSeekerSavedJobsNav",
      pageTitleKey: "jobSeekerSavedJobsPageTitle",
      descriptionKey: "jobSeekerSavedJobsPageIntro",
      marker: "•",
      type: "job-seeker-saved-jobs"
    }
  ],
  portals: [
    {
      id: "super-admin",
      hash: "#dashboard",
      navigationKey: "superAdmin",
      pageTitleKey: "superAdminDashboardTitle",
      descriptionKey: "superAdminDashboardText",
      number: "01",
      type: "dashboard"
    },
    {
      id: "super-admin-companies",
      hash: "#companies",
      navigationKey: "superAdminCompaniesNav",
      pageTitleKey: "superAdminCompaniesTitle",
      descriptionKey: "superAdminCompaniesDescription",
      number: "02",
      type: "companies"
    },
    {
      id: "employer",
      hash: "#employer",
      navigationKey: "employer",
      pageTitleKey: "employerDashboardTitle",
      descriptionKey: "employerDashboardDescription",
      number: "03",
      type: "employer-dashboard"
    },
    {
      id: "job-seeker",
      hash: "#job-seeker",
      navigationKey: "jobSeeker",
      pageTitleKey: "jobSeeker",
      descriptionKey: "jobSeekerDashboardDescription",
      number: "04",
      type: "placeholder"
    }
  ]
});
