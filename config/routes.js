window.HRRouteConfig = Object.freeze({
  defaultPortal: "super-admin",
  employerDataPolicy: {
    deletableEntities: ["UserRoles", "RolePermissions"]
  },
  publicWebsiteLink: {
    id: "public-website",
    href: "./index.html",
    navigationKey: "publicWebsite",
    number: "05"
  },
  superAdminRequestsRoute: {
    id: "super-admin-requests",
    parentId: "super-admin",
    access: "super-admin",
    hash: "#registration-requests",
    navigationKey: "superAdminRequestsNav",
    pageTitleKey: "superAdminRequestsPageTitle",
    descriptionKey: "superAdminRequestsPageDescription",
    marker: "•",
    type: "requests",
    entities: ["Companies"],
    registrationRequests: true
  },
  platformRoutes: [
    {
      id: "super-admin-subscriptions",
      parentId: "super-admin",
      access: "super-admin",
      hash: "#subscriptions",
      navigationKey: "platformSubscriptionsNav",
      pageTitleKey: "platformSubscriptionsTitle",
      descriptionKey: "platformSubscriptionsDescription",
      marker: "•",
      type: "database-module",
      entities: ["SubscriptionPlans", "CompanySubscriptions"]
    },
    {
      id: "super-admin-invoices",
      parentId: "super-admin",
      access: "super-admin",
      hash: "#subscription-invoices",
      navigationKey: "platformInvoicesNav",
      pageTitleKey: "platformInvoicesTitle",
      descriptionKey: "platformInvoicesDescription",
      marker: "•",
      type: "database-module",
      entities: ["SubscriptionInvoices"]
    },
    {
      id: "super-admin-platform-users",
      parentId: "super-admin",
      access: "super-admin",
      hash: "#platform-users",
      navigationKey: "platformUsersNav",
      pageTitleKey: "platformUsersTitle",
      descriptionKey: "platformUsersDescription",
      marker: "•",
      type: "database-module",
      entities: ["PlatformUsers"]
    },
    {
      id: "super-admin-platform-audit",
      parentId: "super-admin",
      access: "super-admin",
      hash: "#platform-audit",
      navigationKey: "platformAuditNav",
      pageTitleKey: "platformAuditTitle",
      descriptionKey: "platformAuditDescription",
      marker: "•",
      type: "database-module",
      entities: ["PlatformAuditLogs"],
      readOnly: true
    },
    {
      id: "super-admin-company-usage",
      parentId: "super-admin",
      access: "super-admin",
      hash: "#company-usage",
      navigationKey: "platformUsageNav",
      pageTitleKey: "platformUsageTitle",
      descriptionKey: "platformUsageDescription",
      marker: "•",
      type: "database-module",
      entities: ["Employees", "Branches"],
      companyUsage: true,
      readOnly: true
    }
  ],
  employerRoutes: [
    {
      id: "employer-company-profile",
      parentId: "employer",
      hash: "#employer-profile",
      navigationKey: "employerCompanyProfileNav",
      pageTitleKey: "employerCompanyProfileTitle",
      descriptionKey: "employerCompanyProfileDescription",
      marker: "•",
      type: "database-module",
      entities: ["Companies"]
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
      type: "database-module",
      entities: ["Departments"]
    },
    {
      id: "employer-positions",
      parentId: "employer",
      hash: "#employer-positions",
      navigationKey: "employerPositionsNav",
      pageTitleKey: "employerPositionsTitle",
      descriptionKey: "employerPositionsDescription",
      marker: "•",
      type: "database-module",
      entities: ["JobPositions"]
    },
    {
      id: "employer-branches",
      parentId: "employer",
      hash: "#employer-branches",
      navigationKey: "employerBranchesNav",
      pageTitleKey: "employerBranchesTitle",
      descriptionKey: "employerBranchesDescription",
      marker: "•",
      type: "database-module",
      entities: ["Branches", "EmployeeBranchAssignments"],
      backendProcedureEntities: ["EmployeeBranchAssignments"]
    },
    {
      id: "employer-employees",
      parentId: "employer",
      hash: "#employer-employees",
      navigationKey: "employerEmployeesNav",
      pageTitleKey: "employerEmployeesTitle",
      descriptionKey: "employerEmployeesDescription",
      marker: "•",
      type: "database-module",
      entities: ["Employees"]
    },
    {
      id: "employer-work-schedules",
      parentId: "employer",
      hash: "#employer-work-schedules",
      navigationKey: "employerWorkSchedulesNav",
      pageTitleKey: "employerWorkSchedulesTitle",
      descriptionKey: "employerWorkSchedulesDescription",
      marker: "•",
      type: "database-module",
      entities: ["WorkSchedules", "WorkScheduleDays", "WorkScheduleFlexRules", "WorkScheduleShifts", "EmployeeScheduleAssignments"],
      backendProcedureEntities: ["EmployeeScheduleAssignments"],
      deferredEntities: ["WorkScheduleFlexRules", "WorkScheduleShifts"]
    },
    {
      id: "employer-attendance",
      parentId: "employer",
      hash: "#employer-attendance",
      navigationKey: "employerAttendanceNav",
      pageTitleKey: "employerAttendanceTitle",
      descriptionKey: "employerAttendanceDescription",
      marker: "•",
      type: "database-module",
      entities: ["Attendance"],
      backendProcedureEntities: ["Attendance"]
    },
    {
      id: "employer-evaluations",
      parentId: "employer",
      hash: "#employer-evaluations",
      navigationKey: "employerEvaluationsNav",
      pageTitleKey: "employerEvaluationsTitle",
      descriptionKey: "employerEvaluationsDescription",
      marker: "•",
      type: "database-module",
      entities: ["AttendanceEvaluations"],
      backendProcedureEntities: ["AttendanceEvaluations"]
    },
    {
      id: "employer-shortfalls",
      parentId: "employer",
      hash: "#employer-shortfalls",
      navigationKey: "employerShortfallsNav",
      pageTitleKey: "employerShortfallsTitle",
      descriptionKey: "employerShortfallsDescription",
      marker: "•",
      type: "database-module",
      entities: ["WorkTimeShortfalls", "WorkTimeShortfallDecisions"],
      backendProcedureEntities: ["WorkTimeShortfalls", "WorkTimeShortfallDecisions"]
    },
    {
      id: "employer-leave",
      parentId: "employer",
      hash: "#employer-leave",
      navigationKey: "employerLeaveNav",
      pageTitleKey: "employerLeaveTitle",
      descriptionKey: "employerLeaveDescription",
      marker: "•",
      type: "database-module",
      entities: ["LeaveTypes", "LeaveRequests", "LeaveBalances", "LeaveBalanceTransactions"],
      backendProcedureEntities: ["LeaveRequests", "LeaveBalances", "LeaveBalanceTransactions"]
    },
    {
      id: "employer-payroll",
      parentId: "employer",
      hash: "#employer-payroll",
      navigationKey: "employerPayrollNav",
      pageTitleKey: "employerPayrollTitle",
      descriptionKey: "employerPayrollDescription",
      marker: "•",
      type: "database-module",
      entities: ["PayrollPeriods", "Payroll", "SalaryComponents", "PayrollDetails"],
      backendProcedureEntities: ["Payroll", "PayrollDetails"]
    },
    {
      id: "employer-contracts",
      parentId: "employer",
      hash: "#employer-contracts",
      navigationKey: "employerContractsNav",
      pageTitleKey: "employerContractsTitle",
      descriptionKey: "employerContractsDescription",
      marker: "•",
      type: "database-module",
      entities: ["EmploymentContracts"]
    },
    {
      id: "employer-access",
      parentId: "employer",
      hash: "#employer-access",
      navigationKey: "employerAccessNav",
      pageTitleKey: "employerAccessTitle",
      descriptionKey: "employerAccessDescription",
      marker: "•",
      type: "database-module",
      entities: ["Users", "Roles", "UserRoles", "RolePermissions", "Permissions"],
      readOnlyEntities: ["Permissions"]
    },
    {
      id: "employer-recruitment",
      parentId: "employer",
      hash: "#employer-recruitment",
      navigationKey: "employerRecruitmentNav",
      pageTitleKey: "employerRecruitmentTitle",
      descriptionKey: "employerRecruitmentPageDescription",
      marker: "•",
      type: "database-module",
      entities: ["JobVacancies", "Candidates", "JobApplications", "JobInterviews", "JobOffers"],
      backendProcedureEntities: ["JobVacancies", "Candidates", "JobApplications", "JobInterviews", "JobOffers"]
    },
    {
      id: "employer-projects",
      parentId: "employer",
      hash: "#employer-projects",
      navigationKey: "employerProjectsNav",
      pageTitleKey: "employerProjectsTitle",
      descriptionKey: "employerProjectsDescription",
      marker: "•",
      type: "database-module",
      entities: ["Projects", "EmployeeProjects"]
    },
    {
      id: "employer-training",
      parentId: "employer",
      hash: "#employer-training",
      navigationKey: "employerTrainingNav",
      pageTitleKey: "employerTrainingTitle",
      descriptionKey: "employerTrainingDescription",
      marker: "•",
      type: "database-module",
      entities: ["TrainingCourses", "EmployeeTraining"]
    },
    {
      id: "employer-notifications",
      parentId: "employer",
      hash: "#employer-notifications",
      navigationKey: "employerNotificationsNav",
      pageTitleKey: "employerNotificationsTitle",
      descriptionKey: "employerNotificationsDescription",
      marker: "•",
      type: "database-module",
      entities: ["Notifications"]
    },
    {
      id: "employer-audit",
      parentId: "employer",
      hash: "#employer-audit",
      navigationKey: "employerAuditNav",
      pageTitleKey: "employerAuditTitle",
      descriptionKey: "employerAuditDescription",
      marker: "•",
      type: "database-module",
      entities: ["AuditLogs"],
      readOnly: true
    }
  ],
  employeeRoutes: [
    {
      id: "employee-dashboard",
      parentId: "employee",
      hash: "#employee",
      navigationKey: "employeeDashboardNav",
      pageTitleKey: "employeeDashboardTitle",
      descriptionKey: "employeeDashboardDescription",
      marker: "•",
      type: "employee-portal"
    },
    {
      id: "employee-attendance",
      parentId: "employee",
      hash: "#employee-attendance",
      navigationKey: "employeeAttendanceNav",
      pageTitleKey: "employeeAttendanceTitle",
      descriptionKey: "employeeAttendanceDescription",
      marker: "•",
      type: "employee-portal"
    },
    {
      id: "employee-leave",
      parentId: "employee",
      hash: "#employee-leave",
      navigationKey: "employeeLeaveNav",
      pageTitleKey: "employeeLeaveTitle",
      descriptionKey: "employeeLeaveDescription",
      marker: "•",
      type: "employee-portal"
    },
    {
      id: "employee-payroll",
      parentId: "employee",
      hash: "#employee-payroll",
      navigationKey: "employeePayrollNav",
      pageTitleKey: "employeePayrollTitle",
      descriptionKey: "employeePayrollDescription",
      marker: "•",
      type: "employee-portal"
    },
    {
      id: "employee-profile",
      parentId: "employee",
      hash: "#employee-profile",
      navigationKey: "employeeProfileNav",
      pageTitleKey: "employeeProfileTitle",
      descriptionKey: "employeeProfileDescription",
      marker: "•",
      type: "employee-portal"
    },
    {
      id: "employee-projects-training",
      parentId: "employee",
      hash: "#employee-projects-training",
      navigationKey: "employeeProjectsTrainingNav",
      pageTitleKey: "employeeProjectsTrainingTitle",
      descriptionKey: "employeeProjectsTrainingDescription",
      marker: "•",
      type: "employee-portal"
    },
    {
      id: "employee-notifications",
      parentId: "employee",
      hash: "#employee-notifications",
      navigationKey: "employeeNotificationsNav",
      pageTitleKey: "employeeNotificationsTitle",
      descriptionKey: "employeeNotificationsDescription",
      marker: "•",
      type: "employee-portal"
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
      access: "super-admin",
      navigationKey: "superAdmin",
      pageTitleKey: "superAdminDashboardTitle",
      descriptionKey: "superAdminDashboardText",
      number: "01",
      type: "dashboard"
    },
    {
      id: "super-admin-companies",
      hash: "#companies",
      access: "super-admin",
      navigationKey: "superAdminCompaniesNav",
      pageTitleKey: "superAdminCompaniesTitle",
      descriptionKey: "superAdminCompaniesDescription",
      number: "02",
      type: "companies",
      entities: ["Companies"]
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
    },
    {
      id: "employee",
      hash: "#employee",
      navigationKey: "employee",
      pageTitleKey: "employeeDashboardTitle",
      descriptionKey: "employeeDashboardDescription",
      number: "06",
      type: "employee-portal"
    }
  ]
});
