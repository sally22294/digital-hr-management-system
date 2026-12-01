const employerEmployeesMockUrl = new URL(
  "../mock/employer/employees.json",
  document.currentScript.src
).href;

window.HREmployerEmployeesService = (function () {
  const storageKey = "digitalHrEmployerEmployees.demo.v1";
  const validStatuses = ["active", "inactive"];
  const validEmploymentTypes = ["full_time", "part_time", "contract", "temporary"];
  const updatesInProgress = new Set();
  let employeesDataPromise;
  let idSequence = 0;

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function copyEmployees(employees) {
    return employees.map((employee) => ({ ...employee }));
  }

  function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T12:00:00");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function isValidPhone(value) {
    if (!value) return true;
    const digits = value.replace(/\D/g, "");
    return /^\+?[0-9()\s.-]+$/.test(value)
      && digits.length >= 7
      && digits.length <= 15;
  }

  function validateRecords(employees) {
    if (!Array.isArray(employees)) {
      throw new Error("Employer employee records must be an array.");
    }

    const identifiers = new Set();
    const codes = new Set();
    employees.forEach((employee) => {
      if (
        !employee
        || typeof employee.mockId !== "string"
        || !employee.mockId.trim()
        || identifiers.has(employee.mockId)
        || typeof employee.employeeCode !== "string"
        || !employee.employeeCode.trim()
        || codes.has(employee.employeeCode.trim().toLocaleUpperCase())
        || typeof employee.fullName !== "string"
        || !employee.fullName.trim()
        || typeof employee.email !== "string"
        || !isValidEmail(employee.email)
        || typeof employee.phone !== "string"
        || !isValidPhone(employee.phone)
        || typeof employee.jobTitle !== "string"
        || !employee.jobTitle.trim()
        || typeof employee.department !== "string"
        || !employee.department.trim()
        || typeof employee.branch !== "string"
        || !employee.branch.trim()
        || !validEmploymentTypes.includes(employee.employmentType)
        || !isValidDate(employee.hireDate)
        || !validStatuses.includes(employee.employmentStatus)
      ) {
        throw new Error("An Employer employee record is incomplete or invalid.");
      }

      identifiers.add(employee.mockId);
      codes.add(employee.employeeCode.trim().toLocaleUpperCase());
    });

    return employees;
  }

  function validateDemoData(data) {
    if (!data || data.presentationOnly !== true) {
      throw new Error("Employer employee demo data must be marked presentation-only.");
    }
    return validateRecords(data.employees);
  }

  function loadEmployees() {
    if (!employeesDataPromise) {
      employeesDataPromise = fetch(employerEmployeesMockUrl)
        .then((response) => {
          if (!response.ok) {
            throw new Error("Unable to load Employer employee demo data (" + response.status + ").");
          }
          return response.json();
        })
        .then(validateDemoData)
        .catch((error) => {
          employeesDataPromise = undefined;
          throw error;
        });
    }
    return employeesDataPromise;
  }

  function readStoredEmployees(defaults) {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw createServiceError("Employer employee demo storage is unavailable.", "storage-unavailable");
    }

    if (raw === null) {
      return { presentationOnly: true, employees: copyEmployees(defaults) };
    }

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError("Employer employee demo storage contains invalid data.", "invalid-storage-data");
    }

    try {
      if (!state || state.presentationOnly !== true) {
        throw new Error("Invalid presentation-only marker.");
      }
      validateRecords(state.employees);
    } catch (error) {
      throw createServiceError("Employer employee demo storage has an invalid structure.", "invalid-storage-data");
    }

    return state;
  }

  function writeStoredEmployees(state) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createServiceError("Employer employee changes could not be saved in this browser.", "storage-unavailable");
    }
  }

  function validateInput(input) {
    const value = input || {};
    const errors = {};
    if (typeof value.employeeCode !== "string" || !value.employeeCode.trim()) {
      errors.employeeCode = "required";
    }
    if (typeof value.fullName !== "string" || !value.fullName.trim()) errors.fullName = "required";
    if (typeof value.email !== "string" || !isValidEmail(value.email.trim())) errors.email = "email";
    if (typeof value.phone !== "string" || !isValidPhone(value.phone.trim())) errors.phone = "phone";
    if (typeof value.jobTitle !== "string" || !value.jobTitle.trim()) errors.jobTitle = "required";
    if (typeof value.department !== "string" || !value.department.trim()) errors.department = "required";
    if (typeof value.branch !== "string" || !value.branch.trim()) errors.branch = "required";
    if (!validEmploymentTypes.includes(value.employmentType)) errors.employmentType = "invalid";
    if (!isValidDate(value.hireDate)) errors.hireDate = "date";
    if (!validStatuses.includes(value.employmentStatus)) errors.employmentStatus = "invalid";
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function cleanInput(input) {
    return {
      employeeCode: input.employeeCode.trim().toLocaleUpperCase(),
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      jobTitle: input.jobTitle.trim(),
      department: input.department.trim(),
      branch: input.branch.trim(),
      employmentType: input.employmentType,
      hireDate: input.hireDate,
      employmentStatus: input.employmentStatus
    };
  }

  function ensureUniqueCode(employees, employeeCode, exceptId) {
    const normalized = String(employeeCode || "").trim().toLocaleUpperCase();
    if (employees.some((employee) => (
      employee.mockId !== exceptId
      && employee.employeeCode.trim().toLocaleUpperCase() === normalized
    ))) {
      throw createServiceError("Employee codes must be unique for this demo company.", "duplicate-code");
    }
  }

  async function mutateEmployees(lockKey, change) {
    if (updatesInProgress.has(lockKey)) {
      throw createServiceError("This employee is already being updated.", "update-in-progress");
    }

    updatesInProgress.add(lockKey);
    try {
      const defaults = await loadEmployees();
      const state = readStoredEmployees(defaults);
      const result = change(state.employees);
      validateRecords(state.employees);
      writeStoredEmployees(state);
      return { ...result };
    } finally {
      updatesInProgress.delete(lockKey);
    }
  }

  function createMockId(employees) {
    let mockId;
    do {
      idSequence += 1;
      mockId = "demo-employee-" + Date.now().toString(36) + "-" + idSequence;
    } while (employees.some((employee) => employee.mockId === mockId));
    return mockId;
  }

  function normalizedText(value) {
    return String(value || "").trim().toLocaleLowerCase();
  }

  function matchesFilters(employee, filters) {
    const search = normalizedText(filters.search);
    return (!search
      || normalizedText(employee.fullName).includes(search)
      || normalizedText(employee.employeeCode).includes(search)
      || normalizedText(employee.email).includes(search))
      && (!filters.employmentStatus || employee.employmentStatus === filters.employmentStatus)
      && (!filters.employmentType || employee.employmentType === filters.employmentType);
  }

  function summarize(employees) {
    return employees.reduce((summary, employee) => {
      summary.totalEmployees += 1;
      if (employee.employmentStatus === "active") summary.activeEmployees += 1;
      if (employee.employmentStatus === "inactive") summary.inactiveEmployees += 1;
      return summary;
    }, { totalEmployees: 0, activeEmployees: 0, inactiveEmployees: 0 });
  }

  function findEmployee(employees, mockId) {
    const employee = employees.find((item) => item.mockId === mockId);
    if (!employee) {
      throw createServiceError("The Employer employee could not be found.", "employee-not-found");
    }
    return employee;
  }

  return {
    validateInput,

    async getEmployeeOverview(filters) {
      const defaults = await loadEmployees();
      const employees = readStoredEmployees(defaults).employees;
      const criteria = filters || {};
      return {
        summary: summarize(employees),
        employees: copyEmployees(employees.filter((employee) => matchesFilters(employee, criteria)))
      };
    },

    async getEmployee(mockId) {
      const defaults = await loadEmployees();
      const employee = readStoredEmployees(defaults).employees
        .find((item) => item.mockId === mockId);
      return employee ? { ...employee } : null;
    },

    async createEmployee(input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The Employer employee form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutateEmployees("create", (employees) => {
        ensureUniqueCode(employees, values.employeeCode);
        const employee = { mockId: createMockId(employees), ...values };
        employees.push(employee);
        return employee;
      });
    },

    async updateEmployee(mockId, input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The Employer employee form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutateEmployees(mockId, (employees) => {
        const employee = findEmployee(employees, mockId);
        ensureUniqueCode(employees, values.employeeCode, mockId);
        Object.assign(employee, values);
        return employee;
      });
    },

    async deleteEmployee(mockId) {
      return mutateEmployees(mockId, (employees) => {
        const index = employees.findIndex((employee) => employee.mockId === mockId);
        if (index < 0) {
          throw createServiceError("The Employer employee could not be found.", "employee-not-found");
        }
        return employees.splice(index, 1)[0];
      });
    }
  };
})();
