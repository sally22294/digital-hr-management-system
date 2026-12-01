const employerDashboardMockUrl = new URL(
  "../mock/employer/dashboard.json",
  document.currentScript.src
).href;

window.HREmployerDashboardService = (function () {
  let dashboardDataPromise;
  const statisticKeys = [
    "totalEmployees",
    "activeEmployees",
    "openVacancies",
    "pendingApplications",
    "pendingLeaveRequests"
  ];
  const vacancyStatuses = ["open", "paused", "closed"];
  const activityTypes = [
    "employeeAdded",
    "leaveSubmitted",
    "applicationReceived",
    "vacancyPublished"
  ];

  function isNonNegativeInteger(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }

  function validateDashboardData(data) {
    if (
      !data ||
      data.presentationOnly !== true ||
      !data.company ||
      typeof data.company.name !== "string" ||
      !data.company.name.trim()
    ) {
      throw new Error("Employer dashboard mock data must be marked presentation-only and include a demo company.");
    }

    if (
      !data.statistics ||
      statisticKeys.some((key) => !isNonNegativeInteger(data.statistics[key])) ||
      data.statistics.activeEmployees > data.statistics.totalEmployees
    ) {
      throw new Error("Employer dashboard mock statistics are incomplete.");
    }

    const workforce = data.workforce;
    if (
      !workforce ||
      !Array.isArray(workforce.departments) ||
      !Array.isArray(workforce.statuses) ||
      workforce.departments.some((department) => {
        return !department ||
          typeof department.labelKey !== "string" ||
          !isNonNegativeInteger(department.count);
      }) ||
      workforce.statuses.some((status) => {
        return !status ||
          !["active", "onLeave", "inactive"].includes(status.type) ||
          typeof status.labelKey !== "string" ||
          !isNonNegativeInteger(status.count);
      })
    ) {
      throw new Error("Employer workforce mock data is incomplete.");
    }

    const departmentTotal = workforce.departments.reduce((total, department) => total + department.count, 0);
    const statusTotal = workforce.statuses.reduce((total, status) => total + status.count, 0);
    if (
      departmentTotal !== data.statistics.totalEmployees ||
      statusTotal !== data.statistics.totalEmployees
    ) {
      throw new Error("Employer workforce mock totals do not match the employee statistic.");
    }

    if (
      !Array.isArray(data.vacancies) ||
      data.vacancies.some((vacancy) => {
        return !vacancy ||
          typeof vacancy.title !== "string" ||
          !vacancy.title.trim() ||
          !isNonNegativeInteger(vacancy.applicationCount) ||
          !vacancyStatuses.includes(vacancy.status);
      }) ||
      data.vacancies.filter((vacancy) => vacancy.status === "open").length !== data.statistics.openVacancies ||
      data.vacancies.reduce((total, vacancy) => total + vacancy.applicationCount, 0) !== data.statistics.pendingApplications
    ) {
      throw new Error("Employer vacancy mock data does not match the recruitment statistics.");
    }

    if (
      !Array.isArray(data.activities) ||
      data.activities.some((activity) => {
        return !activity ||
          !activityTypes.includes(activity.type) ||
          typeof activity.messageKey !== "string" ||
          typeof activity.occurredAt !== "string" ||
          Number.isNaN(Date.parse(activity.occurredAt)) ||
          (activity.subject != null && typeof activity.subject !== "string");
      })
    ) {
      throw new Error("Employer dashboard activity mock data is incomplete.");
    }

    return data;
  }

  function loadDashboardData() {
    if (!dashboardDataPromise) {
      dashboardDataPromise = fetch(employerDashboardMockUrl)
        .then((response) => {
          if (!response.ok) {
            throw new Error("Unable to load Employer dashboard mock data (" + response.status + ").");
          }
          return response.json();
        })
        .then(validateDashboardData)
        .catch((error) => {
          dashboardDataPromise = undefined;
          throw error;
        });
    }

    return dashboardDataPromise;
  }

  return {
    async getDashboardOverview() {
      const results = await Promise.all([
        loadDashboardData(),
        window.HREmployerCompanyService.getCompanyProfile()
      ]);
      const data = results[0];
      const companyProfile = results[1];
      return {
        company: { ...data.company, name: companyProfile.companyName },
        statistics: { ...data.statistics },
        workforce: {
          departments: data.workforce.departments.map((department) => ({ ...department })),
          statuses: data.workforce.statuses.map((status) => ({ ...status }))
        },
        vacancies: data.vacancies.map((vacancy) => ({ ...vacancy })),
        activities: data.activities.map((activity) => ({ ...activity }))
      };
    }
  };
})();
