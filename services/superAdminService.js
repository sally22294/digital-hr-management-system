const superAdminDashboardMockUrl = new URL(
  "../mock/super-admin/dashboard.json",
  document.currentScript.src
).href;

window.HRSuperAdminService = (function () {
  let dashboardDataPromise;

  function validateDashboardData(data) {
    if (!data || data.presentationOnly !== true) {
      throw new Error("Super Admin dashboard mock data must be marked presentation-only.");
    }

    const statistics = data.statistics;
    if (!statistics || ["publishedVacancies", "jobSeekers"].some((key) => {
      return !Number.isSafeInteger(statistics[key]) || statistics[key] < 0;
    })) {
      throw new Error("Super Admin dashboard mock statistics are incomplete.");
    }

    if (!Array.isArray(data.activities)) {
      throw new Error("Super Admin dashboard mock activities must be an array.");
    }

    const validActivityTypes = ["company", "approval", "vacancy", "candidate"];
    data.activities.forEach((activity) => {
      if (
        !activity ||
        !validActivityTypes.includes(activity.type) ||
        typeof activity.messageKey !== "string" ||
        typeof activity.occurredAt !== "string" ||
        Number.isNaN(Date.parse(activity.occurredAt))
      ) {
        throw new Error("A Super Admin activity mock record is incomplete.");
      }
    });

    return data;
  }

  function loadDashboardData() {
    if (!dashboardDataPromise) {
      dashboardDataPromise = fetch(superAdminDashboardMockUrl)
        .then((response) => {
          if (!response.ok) {
            throw new Error("Unable to load Super Admin dashboard mock data (" + response.status + ").");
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
    async getDashboardStatistics() {
      const data = await loadDashboardData();
      const companies = await window.HRSuperAdminCompaniesService.getAllCompanies();
      const summary = companies.reduce((counts, company) => {
        counts[company.status] += 1;
        return counts;
      }, { pending: 0, approved: 0, rejected: 0 });

      return {
        ...data.statistics,
        totalCompanies: companies.length,
        approvedCompanies: summary.approved,
        pendingCompanyRequests: summary.pending,
        rejectedCompanies: summary.rejected
      };
    },

    async getRecentCompanyRequests() {
      const companies = await window.HRSuperAdminCompaniesService.getAllCompanies();
      return companies
        .sort((left, right) => right.registeredAt.localeCompare(left.registeredAt))
        .slice(0, 4)
        .map((company) => ({
          companyName: company.companyName,
          submittedAt: company.registeredAt,
          industryKey: company.industryKey,
          status: company.status
        }));
    },

    async getRecentActivities() {
      const data = await loadDashboardData();
      return data.activities.map((activity) => ({ ...activity }));
    },

    async getDashboardOverview() {
      const [statistics, companyRequests, activities] = await Promise.all([
        this.getDashboardStatistics(),
        this.getRecentCompanyRequests(),
        this.getRecentActivities()
      ]);

      return { statistics, companyRequests, activities };
    }
  };
})();
