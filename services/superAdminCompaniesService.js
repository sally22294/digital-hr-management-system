window.HRSuperAdminCompaniesService = (function () {
  const updatesInProgress = new Set();
  const statusValues = ["pending", "approved", "rejected"];

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function toCompanyView(company, subscriptions, plans) {
    const companySubscriptions = (subscriptions || [])
      .filter((subscription) => subscription.CompanyID === company.CompanyID)
      .map((subscription) => {
        const plan = (plans || []).find((item) => item.PlanID === subscription.PlanID);
        return {
          subscriptionId: subscription.SubscriptionID,
          planName: plan ? plan.PlanName : "",
          status: subscription.SubscriptionStatus,
          startDate: subscription.StartDate,
          endDate: subscription.EndDate
        };
      });

    return {
      mockId: String(company.CompanyID),
      companyCode: company.CompanyCode,
      companyName: company.CompanyName,
      email: company.Email,
      phone: company.Phone,
      address: company.Address,
      timeZoneName: company.TimeZoneName,
      defaultCurrency: company.DefaultCurrency,
      registeredAt: company.CreatedAt,
      status: String(company.CompanyStatus || "").toLowerCase(),
      subscriptions: companySubscriptions
    };
  }

  async function getCurrentCompanies() {
    const [companies, subscriptions, plans] = await Promise.all([
      window.HRDatabaseDemoService.getRows("Companies"),
      window.HRDatabaseDemoService.getRows("CompanySubscriptions"),
      window.HRDatabaseDemoService.getRows("SubscriptionPlans")
    ]);
    return companies.map((company) => toCompanyView(company, subscriptions, plans));
  }

  function createRequestSummary(companies) {
    return companies.reduce((summary, company) => {
      summary.totalRequests += 1;
      if (company.status === "pending") summary.pendingRequests += 1;
      if (company.status === "approved") summary.approvedRequests += 1;
      if (company.status === "rejected") summary.rejectedRequests += 1;
      return summary;
    }, {
      totalRequests: 0,
      pendingRequests: 0,
      approvedRequests: 0,
      rejectedRequests: 0
    });
  }

  function matchesFilters(company, filters) {
    const search = String(filters.search || "").trim().toLocaleLowerCase();
    return (!search || [company.companyName, company.companyCode, company.email]
      .some((value) => String(value || "").toLocaleLowerCase().includes(search)))
      && (!filters.status || company.status === filters.status);
  }

  return {
    async getAllCompanies() {
      return getCurrentCompanies();
    },

    async createCompany(values) {
      const company = await window.HRDatabaseDemoService.createRecord("Companies", values || {});
      return toCompanyView(company, [], []);
    },

    async updateCompany(companyId, values) {
      const source = values || {};
      if (Object.prototype.hasOwnProperty.call(source, "CompanyStatus")) {
        throw createServiceError(
          "Company status must be reviewed through Registration Requests.",
          "status-managed-by-requests"
        );
      }
      const company = await window.HRDatabaseDemoService.updateRecord(
        "Companies",
        Number(companyId),
        source
      );
      return toCompanyView(company, [], []);
    },

    async getCompanyById(companyId) {
      const companies = await getCurrentCompanies();
      const company = companies.find((item) => item.mockId === String(companyId));
      return company ? { ...company } : null;
    },

    async searchCompanies(query) {
      const criteria = { search: query };
      return (await getCurrentCompanies()).filter((company) => matchesFilters(company, criteria));
    },

    async filterCompaniesByStatus(status) {
      const companies = await getCurrentCompanies();
      return companies.filter((company) => !status || company.status === status);
    },

    async getCompanies(filters) {
      const criteria = filters || {};
      return (await getCurrentCompanies()).filter((company) => matchesFilters(company, criteria));
    },

    async getRegistrationRequestOverview() {
      const requests = (await getCurrentCompanies())
        .sort((left, right) => String(right.registeredAt || "").localeCompare(String(left.registeredAt || "")));
      return {
        requests,
        summary: createRequestSummary(requests)
      };
    },

    async getRegistrationRequests(filters) {
      const criteria = filters || {};
      const requests = await getCurrentCompanies();
      return requests
        .filter((company) => matchesFilters(company, criteria))
        .sort((left, right) => String(right.registeredAt || "").localeCompare(String(left.registeredAt || "")));
    },

    async updateRequestStatus(companyId, status) {
      if (!statusValues.slice(1).includes(status)) {
        throw createServiceError("A company request can only be approved or rejected.", "invalid-request-status");
      }
      const id = String(companyId);
      if (updatesInProgress.has(id)) {
        throw createServiceError("This company request is already being processed.", "request-processing");
      }

      updatesInProgress.add(id);
      try {
        const company = (await getCurrentCompanies()).find((item) => item.mockId === id);
        if (!company) {
          throw createServiceError("The company request could not be found.", "request-not-found");
        }
        if (company.status !== "pending") {
          throw createServiceError("This company request has already been processed.", "request-already-processed");
        }
        const updated = await window.HRDatabaseDemoService.updateRecord(
          "Companies",
          Number(id),
          { CompanyStatus: status }
        );
        return toCompanyView(updated);
      } finally {
        updatesInProgress.delete(id);
      }
    }
  };
})();
