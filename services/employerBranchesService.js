const employerBranchesMockUrl = new URL(
  "../mock/employer/branches.json",
  document.currentScript.src
).href;

window.HREmployerBranchesService = (function () {
  const storageKey = "digitalHrEmployerBranches.demo.v1";
  const validStatuses = ["active", "inactive"];
  const updatesInProgress = new Set();
  let branchesDataPromise;
  let idSequence = 0;

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function copyBranches(branches) {
    return branches.map((branch) => ({ ...branch }));
  }

  function isValidDate(value) {
    return typeof value === "string"
      && /^\d{4}-\d{2}-\d{2}$/.test(value)
      && !Number.isNaN(Date.parse(value + "T12:00:00"));
  }

  function isValidEmail(value) {
    return !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function isValidPhone(value) {
    if (!value) return true;
    const digits = value.replace(/\D/g, "");
    return /^\+?[0-9()\s.-]+$/.test(value)
      && digits.length >= 7
      && digits.length <= 15;
  }

  function validateRecords(branches) {
    if (!Array.isArray(branches)) {
      throw new Error("Employer branch records must be an array.");
    }

    const identifiers = new Set();
    const codes = new Set();
    branches.forEach((branch) => {
      if (
        !branch
        || typeof branch.mockId !== "string"
        || !branch.mockId.trim()
        || identifiers.has(branch.mockId)
        || typeof branch.name !== "string"
        || !branch.name.trim()
        || typeof branch.code !== "string"
        || !branch.code.trim()
        || codes.has(branch.code.trim().toLocaleUpperCase())
        || typeof branch.country !== "string"
        || !branch.country.trim()
        || typeof branch.city !== "string"
        || !branch.city.trim()
        || typeof branch.address !== "string"
        || !branch.address.trim()
        || typeof branch.contactPhone !== "string"
        || !isValidPhone(branch.contactPhone)
        || typeof branch.contactEmail !== "string"
        || !isValidEmail(branch.contactEmail)
        || !validStatuses.includes(branch.status)
        || !isValidDate(branch.createdAt)
      ) {
        throw new Error("An Employer branch record is incomplete or invalid.");
      }

      identifiers.add(branch.mockId);
      codes.add(branch.code.trim().toLocaleUpperCase());
    });

    return branches;
  }

  function validateDemoData(data) {
    if (!data || data.presentationOnly !== true) {
      throw new Error("Employer branch demo data must be marked presentation-only.");
    }
    return validateRecords(data.branches);
  }

  function loadBranches() {
    if (!branchesDataPromise) {
      branchesDataPromise = fetch(employerBranchesMockUrl)
        .then((response) => {
          if (!response.ok) {
            throw new Error("Unable to load Employer branch demo data (" + response.status + ").");
          }
          return response.json();
        })
        .then(validateDemoData)
        .catch((error) => {
          branchesDataPromise = undefined;
          throw error;
        });
    }
    return branchesDataPromise;
  }

  function readStoredBranches(defaults) {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw createServiceError("Employer branch demo storage is unavailable.", "storage-unavailable");
    }

    if (raw === null) {
      return { presentationOnly: true, branches: copyBranches(defaults) };
    }

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError("Employer branch demo storage contains invalid data.", "invalid-storage-data");
    }

    try {
      if (!state || state.presentationOnly !== true) {
        throw new Error("Invalid presentation-only marker.");
      }
      validateRecords(state.branches);
    } catch (error) {
      throw createServiceError("Employer branch demo storage has an invalid structure.", "invalid-storage-data");
    }

    return state;
  }

  function writeStoredBranches(state) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createServiceError("Employer branch changes could not be saved in this browser.", "storage-unavailable");
    }
  }

  function validateInput(input) {
    const value = input || {};
    const errors = {};
    if (typeof value.name !== "string" || !value.name.trim()) errors.name = "required";
    if (typeof value.code !== "string" || !value.code.trim()) errors.code = "required";
    if (typeof value.country !== "string" || !value.country.trim()) errors.country = "required";
    if (typeof value.city !== "string" || !value.city.trim()) errors.city = "required";
    if (typeof value.address !== "string" || !value.address.trim()) errors.address = "required";
    if (typeof value.contactEmail !== "string" || !isValidEmail(value.contactEmail.trim())) {
      errors.contactEmail = "email";
    }
    if (typeof value.contactPhone !== "string" || !isValidPhone(value.contactPhone.trim())) {
      errors.contactPhone = "phone";
    }
    if (!validStatuses.includes(value.status)) errors.status = "invalid";
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function cleanInput(input) {
    return {
      name: input.name.trim(),
      code: input.code.trim().toLocaleUpperCase(),
      country: input.country.trim(),
      city: input.city.trim(),
      address: input.address.trim(),
      contactPhone: input.contactPhone.trim(),
      contactEmail: input.contactEmail.trim(),
      status: input.status
    };
  }

  function ensureUniqueCode(branches, code, exceptId) {
    const normalized = String(code || "").trim().toLocaleUpperCase();
    if (branches.some((branch) => (
      branch.mockId !== exceptId
      && branch.code.trim().toLocaleUpperCase() === normalized
    ))) {
      throw createServiceError("Branch codes must be unique for this demo company.", "duplicate-code");
    }
  }

  async function mutateBranches(lockKey, change) {
    if (updatesInProgress.has(lockKey)) {
      throw createServiceError("This branch is already being updated.", "update-in-progress");
    }

    updatesInProgress.add(lockKey);
    try {
      const defaults = await loadBranches();
      const state = readStoredBranches(defaults);
      const result = change(state.branches);
      validateRecords(state.branches);
      writeStoredBranches(state);
      return { ...result };
    } finally {
      updatesInProgress.delete(lockKey);
    }
  }

  function findBranch(branches, mockId) {
    const branch = branches.find((item) => item.mockId === mockId);
    if (!branch) {
      throw createServiceError("The Employer branch could not be found.", "branch-not-found");
    }
    return branch;
  }

  function createMockId(branches) {
    let mockId;
    do {
      idSequence += 1;
      mockId = "demo-branch-" + Date.now().toString(36) + "-" + idSequence;
    } while (branches.some((branch) => branch.mockId === mockId));
    return mockId;
  }

  function normalizedText(value) {
    return String(value || "").trim().toLocaleLowerCase();
  }

  function matchesFilters(branch, filters) {
    const search = normalizedText(filters.search);
    return (!search
      || normalizedText(branch.name).includes(search)
      || normalizedText(branch.code).includes(search))
      && (!filters.status || branch.status === filters.status)
      && (!filters.country || normalizedText(branch.country) === normalizedText(filters.country))
      && (!filters.city || normalizedText(branch.city) === normalizedText(filters.city));
  }

  function summarize(branches) {
    return branches.reduce((summary, branch) => {
      summary.totalBranches += 1;
      if (branch.status === "active") summary.activeBranches += 1;
      if (branch.status === "inactive") summary.inactiveBranches += 1;
      return summary;
    }, { totalBranches: 0, activeBranches: 0, inactiveBranches: 0 });
  }

  function uniqueValues(branches, key) {
    return Array.from(new Set(branches.map((branch) => branch[key])))
      .sort((left, right) => left.localeCompare(right, undefined, { sensitivity: "base" }));
  }

  return {
    validateInput,

    async getBranchOverview(filters) {
      const defaults = await loadBranches();
      const branches = readStoredBranches(defaults).branches;
      const criteria = filters || {};
      return {
        summary: summarize(branches),
        branches: copyBranches(branches.filter((branch) => matchesFilters(branch, criteria))),
        countries: uniqueValues(branches, "country"),
        cities: uniqueValues(branches, "city")
      };
    },

    async getBranch(mockId) {
      const defaults = await loadBranches();
      const branch = readStoredBranches(defaults).branches
        .find((item) => item.mockId === mockId);
      return branch ? { ...branch } : null;
    },

    async createBranch(input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The Employer branch form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutateBranches("create", (branches) => {
        ensureUniqueCode(branches, values.code);
        const branch = {
          mockId: createMockId(branches),
          ...values,
          createdAt: new Date().toISOString().slice(0, 10)
        };
        branches.push(branch);
        return branch;
      });
    },

    async updateBranch(mockId, input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The Employer branch form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutateBranches(mockId, (branches) => {
        const branch = findBranch(branches, mockId);
        ensureUniqueCode(branches, values.code, mockId);
        Object.assign(branch, values);
        return branch;
      });
    },

    async setBranchStatus(mockId, status) {
      if (!validStatuses.includes(status)) {
        throw createServiceError("The Employer branch status is invalid.", "invalid-status");
      }
      return mutateBranches(mockId, (branches) => {
        const branch = findBranch(branches, mockId);
        if (branch.status === status) {
          throw createServiceError("The Employer branch already has this status.", "already-status");
        }
        branch.status = status;
        return branch;
      });
    },

    async deleteBranch(mockId) {
      return mutateBranches(mockId, (branches) => {
        const index = branches.findIndex((branch) => branch.mockId === mockId);
        if (index < 0) {
          throw createServiceError("The Employer branch could not be found.", "branch-not-found");
        }
        return branches.splice(index, 1)[0];
      });
    }
  };
})();
