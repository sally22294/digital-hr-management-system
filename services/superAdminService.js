window.HRSuperAdminService = (function () {
  async function getCompanyRows() {
    return window.HRDatabaseDemoService.getRows("Companies");
  }

  async function getDashboardStatistics() {
    const [
      companies,
      vacancies,
      jobSeekers,
      plans,
      subscriptions,
      invoices,
      platformUsers
    ] = await Promise.all([
      getCompanyRows(),
      window.HRDatabaseDemoService.getRows("JobVacancies"),
      Promise.resolve(window.HRJobSeekerAuthService.getProfileCount()),
      window.HRDatabaseDemoService.getRows("SubscriptionPlans"),
      window.HRDatabaseDemoService.getRows("CompanySubscriptions"),
      window.HRDatabaseDemoService.getRows("SubscriptionInvoices"),
      window.HRDatabaseDemoService.getRows("PlatformUsers")
    ]);

    return {
      totalCompanies: companies.length,
      approvedCompanies: companies.filter((company) => String(company.CompanyStatus || "").toLowerCase() === "approved").length,
      pendingCompanyRequests: companies.filter((company) => String(company.CompanyStatus || "").toLowerCase() === "pending").length,
      rejectedCompanies: companies.filter((company) => String(company.CompanyStatus || "").toLowerCase() === "rejected").length,
      publishedVacancies: vacancies.filter((vacancy) => (
        String(vacancy.VacancyStatus || "").toLowerCase() === "published"
      )).length,
      jobSeekers,
      subscriptionPlans: plans.length,
      companySubscriptions: subscriptions.length,
      subscriptionInvoices: invoices.length,
      platformUsers: platformUsers.length
    };
  }

  async function getRecentCompanyRequests() {
    const companies = await getCompanyRows();
    return companies
      .filter((company) => String(company.CompanyStatus || "").toLowerCase() === "pending")
      .slice()
      .sort((left, right) => String(right.CreatedAt || "").localeCompare(String(left.CreatedAt || "")))
      .slice(0, 4)
      .map((company) => ({
        companyName: company.CompanyName,
        submittedAt: company.CreatedAt,
        email: company.Email,
        status: String(company.CompanyStatus || "").toLowerCase()
      }));
  }

  async function getRecentActivities() {
    const platformLogs = await window.HRDatabaseDemoService.getRows("PlatformAuditLogs");
    return platformLogs
      .filter((log) => typeof log.ActionDate === "string" && typeof log.ActionType === "string")
      .sort((left, right) => String(right.ActionDate || "").localeCompare(String(left.ActionDate || "")))
      .slice(0, 5)
      .map((log) => ({
        type: "approval",
        messageKey: "superAdminActivityAuditEntry",
        subject: log.ActionType,
        occurredAt: log.ActionDate
      }));
  }

  async function getDashboardOverview() {
    const [statistics, companyRequests, activities] = await Promise.all([
      getDashboardStatistics(),
      getRecentCompanyRequests(),
      getRecentActivities()
    ]);
    return { statistics, companyRequests, activities };
  }

  return {
    getDashboardStatistics,
    getRecentCompanyRequests,
    getRecentActivities,
    getDashboardOverview
  };
})();
