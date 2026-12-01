const superAdminCompaniesMockUrl = new URL(
  "../mock/super-admin/companies.json",
  document.currentScript.src
).href;

window.HRSuperAdminCompaniesService = (function () {
  const storageKey = "digitalHrSuperAdminCompanyDecisions.demo.v1";
  let companiesDataPromise;
  const validStatuses = ["pending", "approved", "rejected"];
  const updatesInProgress = new Set();

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function validateCompaniesData(data) {
    if (!data || data.presentationOnly !== true || !Array.isArray(data.companies)) {
      throw new Error("Super Admin company mock data must be marked presentation-only.");
    }

    const identifiers = new Set();
    data.companies.forEach((company) => {
      if (
        !company ||
        typeof company.mockId !== "string" ||
        !company.mockId ||
        identifiers.has(company.mockId) ||
        typeof company.companyName !== "string" ||
        !company.companyName ||
        typeof company.industryKey !== "string" ||
        typeof company.registeredAt !== "string" ||
        Number.isNaN(Date.parse(company.registeredAt)) ||
        !validStatuses.includes(company.status)
      ) {
        throw new Error("A Super Admin company mock record is incomplete.");
      }

      identifiers.add(company.mockId);
      ["contactPerson", "email", "website", "descriptionKey"].forEach((key) => {
        if (company[key] != null && typeof company[key] !== "string") {
          throw new Error("A Super Admin company mock field is invalid: " + key + ".");
        }
      });
      if (company.website) {
        let websiteUrl;
        try {
          websiteUrl = new URL(company.website);
        } catch (error) {
          throw new Error("A Super Admin company mock website must be a valid HTTP or HTTPS URL.");
        }
        if (websiteUrl.protocol !== "http:" && websiteUrl.protocol !== "https:") {
          throw new Error("A Super Admin company mock website must use HTTP or HTTPS.");
        }
      }
    });

    return data.companies;
  }

  function loadCompanies() {
    if (!companiesDataPromise) {
      companiesDataPromise = fetch(superAdminCompaniesMockUrl)
        .then((response) => {
          if (!response.ok) {
            throw new Error("Unable to load Super Admin company mock data (" + response.status + ").");
          }
          return response.json();
        })
        .then(validateCompaniesData)
        .catch((error) => {
          companiesDataPromise = undefined;
          throw error;
        });
    }

    return companiesDataPromise;
  }

  function readDecisionState(companies) {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw createServiceError("Super Admin demo company storage is unavailable.", "storage-unavailable");
    }

    if (raw === null) return { presentationOnly: true, decisions: {} };

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError("Super Admin demo company storage contains invalid data.", "invalid-storage-data");
    }
    if (
      !state ||
      state.presentationOnly !== true ||
      !state.decisions ||
      typeof state.decisions !== "object" ||
      Array.isArray(state.decisions)
    ) {
      throw createServiceError("Super Admin demo company storage has an invalid structure.", "invalid-storage-data");
    }

    const knownIds = new Set(companies.map((company) => company.mockId));
    Object.entries(state.decisions).forEach(([mockId, decision]) => {
      if (
        !knownIds.has(mockId) ||
        !decision ||
        !["approved", "rejected"].includes(decision.status) ||
        (decision.status === "rejected" &&
          (typeof decision.rejectionReason !== "string" || !decision.rejectionReason.trim())) ||
        (decision.rejectionReason != null && typeof decision.rejectionReason !== "string")
      ) {
        throw createServiceError("Super Admin demo company storage has an invalid decision.", "invalid-storage-data");
      }
    });

    return state;
  }

  function writeDecisionState(state) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createServiceError("Super Admin demo company decision could not be saved in this browser.", "storage-unavailable");
    }
  }

  async function getCurrentCompanies() {
    const companies = await loadCompanies();
    const state = readDecisionState(companies);
    return companies.map((company) => ({
      ...company,
      ...(state.decisions[company.mockId] || {})
    }));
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

  function copyCompanies(companies) {
    return companies.map((company) => ({ ...company }));
  }

  function matchesFilters(company, filters) {
    const search = String(filters.search || "").trim().toLocaleLowerCase();
    return (!search || company.companyName.toLocaleLowerCase().includes(search))
      && (!filters.status || company.status === filters.status)
      && (!filters.industry || company.industryKey === filters.industry);
  }

  function matchesRequestFilters(company, filters) {
    const search = String(filters.search || "").trim().toLocaleLowerCase();
    const searchableFields = [
      company.companyName,
      company.industryKey,
      company.contactPerson,
      company.email,
      company.registeredAt,
      company.status,
      company.rejectionReason
    ];
    return (!search || searchableFields.some((value) => (
      value && value.toLocaleLowerCase().includes(search)
    ))) && (!filters.status || company.status === filters.status);
  }

  return {
    async getAllCompanies() {
      return copyCompanies(await getCurrentCompanies());
    },

    async getCompanyById(mockId) {
      const companies = await getCurrentCompanies();
      const company = companies.find((item) => item.mockId === mockId);
      return company ? { ...company } : null;
    },

    async searchCompanies(query) {
      const search = String(query || "").trim().toLocaleLowerCase();
      const companies = await getCurrentCompanies();
      return copyCompanies(companies.filter((company) => (
        !search || company.companyName.toLocaleLowerCase().includes(search)
      )));
    },

    async filterCompaniesByStatus(status) {
      const companies = await getCurrentCompanies();
      return copyCompanies(companies.filter((company) => !status || company.status === status));
    },

    async filterCompaniesByIndustry(industryKey) {
      const companies = await getCurrentCompanies();
      return copyCompanies(companies.filter((company) => !industryKey || company.industryKey === industryKey));
    },

    async getCompanies(filters) {
      const criteria = filters || {};
      return copyCompanies((await getCurrentCompanies()).filter((company) => matchesFilters(company, criteria)));
    },

    async getRegistrationRequestOverview() {
      const requests = (await getCurrentCompanies())
        .sort((left, right) => right.registeredAt.localeCompare(left.registeredAt));
      return {
        requests: copyCompanies(requests),
        summary: createRequestSummary(requests)
      };
    },

    async getRegistrationRequests(filters) {
      const criteria = filters || {};
      const requests = await getCurrentCompanies();
      return copyCompanies(requests
        .filter((company) => matchesRequestFilters(company, criteria))
        .sort((left, right) => right.registeredAt.localeCompare(left.registeredAt)));
    },

    async updateRequestStatus(mockId, status, rejectionReason) {
      if (!["approved", "rejected"].includes(status)) {
        throw createServiceError("A company request can only be approved or rejected.", "invalid-request-status");
      }
      if (updatesInProgress.has(mockId)) {
        throw createServiceError("This company request is already being processed.", "request-processing");
      }

      updatesInProgress.add(mockId);
      try {
        const companies = await loadCompanies();
        const company = (await getCurrentCompanies()).find((item) => item.mockId === mockId);
        if (!company) {
          throw createServiceError("The company request could not be found.", "request-not-found");
        }
        if (company.status !== "pending") {
          throw createServiceError("This company request has already been processed.", "request-already-processed");
        }

        const reason = String(rejectionReason || "").trim();
        if (status === "rejected" && !reason) {
          throw createServiceError("A rejection reason is required.", "rejection-reason-required");
        }

        const state = readDecisionState(companies);
        const decision = status === "rejected"
          ? { status, rejectionReason: reason }
          : { status };
        state.decisions[mockId] = decision;
        writeDecisionState(state);
        return { ...company, ...decision };
      } finally {
        updatesInProgress.delete(mockId);
      }
    }
  };
})();
