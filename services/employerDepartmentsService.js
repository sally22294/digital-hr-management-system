const employerDepartmentsMockUrl = new URL(
  "../mock/employer/departments.json",
  document.currentScript.src
).href;

window.HREmployerDepartmentsService = (function () {
  const storageKey = "digitalHrEmployerDepartments.demo.v1";
  const validStatuses = ["active", "inactive"];
  const updatesInProgress = new Set();
  let departmentsDataPromise;
  let idSequence = 0;

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function copyDepartments(departments) {
    return departments.map((department) => ({ ...department }));
  }

  function isValidDate(value) {
    return typeof value === "string"
      && /^\d{4}-\d{2}-\d{2}$/.test(value)
      && !Number.isNaN(Date.parse(value + "T12:00:00"));
  }

  function validateRecords(departments) {
    if (!Array.isArray(departments)) {
      throw new Error("Employer department records must be an array.");
    }

    const identifiers = new Set();
    const codes = new Set();
    departments.forEach((department) => {
      if (
        !department
        || typeof department.mockId !== "string"
        || !department.mockId.trim()
        || identifiers.has(department.mockId)
        || typeof department.name !== "string"
        || !department.name.trim()
        || typeof department.code !== "string"
        || !department.code.trim()
        || codes.has(department.code.trim().toLocaleUpperCase())
        || typeof department.description !== "string"
        || !validStatuses.includes(department.status)
        || !Number.isInteger(department.employeeCount)
        || department.employeeCount < 0
        || !isValidDate(department.createdAt)
      ) {
        throw new Error("An Employer department record is incomplete or invalid.");
      }

      identifiers.add(department.mockId);
      codes.add(department.code.trim().toLocaleUpperCase());
    });

    return departments;
  }

  function validateDemoData(data) {
    if (!data || data.presentationOnly !== true) {
      throw new Error("Employer department demo data must be marked presentation-only.");
    }
    return validateRecords(data.departments);
  }

  function loadDepartments() {
    if (!departmentsDataPromise) {
      departmentsDataPromise = fetch(employerDepartmentsMockUrl)
        .then((response) => {
          if (!response.ok) {
            throw new Error("Unable to load Employer department demo data (" + response.status + ").");
          }
          return response.json();
        })
        .then(validateDemoData)
        .catch((error) => {
          departmentsDataPromise = undefined;
          throw error;
        });
    }
    return departmentsDataPromise;
  }

  function readStoredDepartments(defaults) {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw createServiceError("Employer department demo storage is unavailable.", "storage-unavailable");
    }

    if (raw === null) {
      return { presentationOnly: true, departments: copyDepartments(defaults) };
    }

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError("Employer department demo storage contains invalid data.", "invalid-storage-data");
    }

    try {
      if (!state || state.presentationOnly !== true) {
        throw new Error("Invalid presentation-only marker.");
      }
      validateRecords(state.departments);
    } catch (error) {
      throw createServiceError("Employer department demo storage has an invalid structure.", "invalid-storage-data");
    }

    return state;
  }

  function writeStoredDepartments(state) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createServiceError("Employer department changes could not be saved in this browser.", "storage-unavailable");
    }
  }

  function normalizedCode(value) {
    return String(value || "").trim().toLocaleUpperCase();
  }

  function validateInput(input) {
    const value = input || {};
    const errors = {};
    if (typeof value.name !== "string" || !value.name.trim()) errors.name = "required";
    if (typeof value.code !== "string" || !value.code.trim()) errors.code = "required";
    if (typeof value.description !== "string") errors.description = "invalid";
    if (!validStatuses.includes(value.status)) errors.status = "invalid";
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function cleanInput(input) {
    return {
      name: input.name.trim(),
      code: input.code.trim().toLocaleUpperCase(),
      description: input.description.trim(),
      status: input.status
    };
  }

  function ensureUniqueCode(departments, code, exceptId) {
    const normalized = normalizedCode(code);
    if (departments.some((department) => (
      department.mockId !== exceptId && normalizedCode(department.code) === normalized
    ))) {
      throw createServiceError("Department codes must be unique for this demo company.", "duplicate-code");
    }
  }

  async function mutateDepartments(lockKey, change) {
    if (updatesInProgress.has(lockKey)) {
      throw createServiceError("This department is already being updated.", "update-in-progress");
    }

    updatesInProgress.add(lockKey);
    try {
      const defaults = await loadDepartments();
      const state = readStoredDepartments(defaults);
      const result = change(state.departments);
      validateRecords(state.departments);
      writeStoredDepartments(state);
      return { ...result };
    } finally {
      updatesInProgress.delete(lockKey);
    }
  }

  function findDepartment(departments, mockId) {
    const department = departments.find((item) => item.mockId === mockId);
    if (!department) {
      throw createServiceError("The Employer department could not be found.", "department-not-found");
    }
    return department;
  }

  function matchesFilters(department, filters) {
    const search = String(filters.search || "").trim().toLocaleLowerCase();
    return (!search
      || department.name.toLocaleLowerCase().includes(search)
      || department.code.toLocaleLowerCase().includes(search))
      && (!filters.status || department.status === filters.status);
  }

  function createMockId(departments) {
    let mockId;
    do {
      idSequence += 1;
      mockId = "demo-dept-" + Date.now().toString(36) + "-" + idSequence;
    } while (departments.some((department) => department.mockId === mockId));
    return mockId;
  }

  function summarize(departments) {
    return departments.reduce((summary, department) => {
      summary.totalDepartments += 1;
      if (department.status === "active") summary.activeDepartments += 1;
      if (department.status === "inactive") summary.inactiveDepartments += 1;
      return summary;
    }, { totalDepartments: 0, activeDepartments: 0, inactiveDepartments: 0 });
  }

  return {
    validateInput,

    async getDepartmentOverview(filters) {
      const defaults = await loadDepartments();
      const departments = readStoredDepartments(defaults).departments;
      const criteria = filters || {};
      return {
        summary: summarize(departments),
        departments: copyDepartments(departments.filter((department) => matchesFilters(department, criteria)))
      };
    },

    async getDepartment(mockId) {
      const defaults = await loadDepartments();
      const department = readStoredDepartments(defaults).departments
        .find((item) => item.mockId === mockId);
      return department ? { ...department } : null;
    },

    async createDepartment(input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The Employer department form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutateDepartments("create", (departments) => {
        ensureUniqueCode(departments, values.code);
        const department = {
          mockId: createMockId(departments),
          ...values,
          employeeCount: 0,
          createdAt: new Date().toISOString().slice(0, 10)
        };
        departments.push(department);
        return department;
      });
    },

    async updateDepartment(mockId, input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The Employer department form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutateDepartments(mockId, (departments) => {
        const department = findDepartment(departments, mockId);
        ensureUniqueCode(departments, values.code, mockId);
        Object.assign(department, values);
        return department;
      });
    },

    async setDepartmentStatus(mockId, status) {
      if (!validStatuses.includes(status)) {
        throw createServiceError("The Employer department status is invalid.", "invalid-status");
      }
      return mutateDepartments(mockId, (departments) => {
        const department = findDepartment(departments, mockId);
        if (department.status === status) {
          throw createServiceError("The Employer department already has this status.", "already-status");
        }
        department.status = status;
        return department;
      });
    },

    async deleteDepartment(mockId) {
      return mutateDepartments(mockId, (departments) => {
        const index = departments.findIndex((department) => department.mockId === mockId);
        if (index < 0) {
          throw createServiceError("The Employer department could not be found.", "department-not-found");
        }
        if (departments[index].employeeCount > 0) {
          throw createServiceError(
            "The Employer department has associated demonstration employees.",
            "has-employees"
          );
        }
        return departments.splice(index, 1)[0];
      });
    }
  };
})();
