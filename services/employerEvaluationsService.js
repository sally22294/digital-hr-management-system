const employerEvaluationsMockUrl = new URL(
  "../mock/employer/evaluations.json",
  document.currentScript.src
).href;

window.HREmployerEvaluationsService = (function () {
  const storageKey = "digitalHrEmployerEvaluations.demo.v1";
  const statuses = ["draft", "completed"];
  const criteriaKeys = ["quality", "productivity", "teamwork", "reliability"];
  const updatesInProgress = new Set();
  let dataPromise;
  let idSequence = 0;

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T12:00:00");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function isRating(value) {
    return Number.isInteger(value) && value >= 1 && value <= 5;
  }

  function copyRecord(record) {
    return { ...record, criteria: { ...record.criteria } };
  }

  function validateRecords(records) {
    if (!Array.isArray(records)) throw new Error("Employer evaluations must be an array.");
    const identifiers = new Set();

    records.forEach((record) => {
      const hasRating = record && (record.overallRating === null || isRating(record.overallRating));
      const hasCriteria = record && record.criteria
        && criteriaKeys.every((key) => record.criteria[key] === null || isRating(record.criteria[key]));
      const completed = record && record.status === "completed";
      if (
        !record
        || typeof record.mockId !== "string"
        || !record.mockId.trim()
        || identifiers.has(record.mockId)
        || typeof record.employeeMockId !== "string"
        || !record.employeeMockId.trim()
        || !isValidDate(record.evaluationDate)
        || typeof record.evaluationPeriod !== "string"
        || !hasRating
        || !hasCriteria
        || (completed && (
          !isRating(record.overallRating)
          || !criteriaKeys.every((key) => isRating(record.criteria[key]))
        ))
        || typeof record.strengths !== "string"
        || typeof record.areasForImprovement !== "string"
        || typeof record.managerComments !== "string"
        || !statuses.includes(record.status)
      ) {
        throw new Error("An Employer evaluation is incomplete or invalid.");
      }
      identifiers.add(record.mockId);
    });

    return records;
  }

  function loadRecords() {
    if (!dataPromise) {
      dataPromise = fetch(employerEvaluationsMockUrl)
        .then((response) => {
          if (!response.ok) {
            throw new Error("Unable to load Employer evaluation demo data (" + response.status + ").");
          }
          return response.json();
        })
        .then((data) => {
          if (!data || data.presentationOnly !== true) {
            throw new Error("Employer evaluation demo data must be marked presentation-only.");
          }
          validateRecords(data.records);
          return data.records.map(copyRecord);
        })
        .catch((error) => {
          dataPromise = undefined;
          throw error;
        });
    }
    return dataPromise;
  }

  function readStoredRecords(defaults) {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw createServiceError("Employer evaluation browser storage is unavailable.", "storage-unavailable");
    }
    if (raw === null) return { presentationOnly: true, records: defaults.map(copyRecord) };

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError("Employer evaluation browser storage contains invalid data.", "invalid-storage-data");
    }
    try {
      if (!state || state.presentationOnly !== true) throw new Error("Invalid presentation-only marker.");
      validateRecords(state.records);
    } catch (error) {
      throw createServiceError("Employer evaluation browser storage has an invalid structure.", "invalid-storage-data");
    }
    return { presentationOnly: true, records: state.records.map(copyRecord) };
  }

  function writeStoredRecords(state) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createServiceError("Employer evaluation changes could not be saved in this browser.", "storage-unavailable");
    }
  }

  function validateInput(input) {
    const value = input || {};
    const errors = {};
    if (typeof value.employeeMockId !== "string" || !value.employeeMockId.trim()) {
      errors.employeeMockId = "required";
    }
    if (!isValidDate(value.evaluationDate)) errors.evaluationDate = "date";
    if (typeof value.evaluationPeriod !== "string") errors.evaluationPeriod = "invalid";
    if (!statuses.includes(value.status)) errors.status = "invalid";

    const overallRating = value.overallRating === "" || value.overallRating == null
      ? null
      : Number(value.overallRating);
    if (overallRating !== null && !isRating(overallRating)) errors.overallRating = "rating";
    if (!value.criteria || typeof value.criteria !== "object" || Array.isArray(value.criteria)) {
      criteriaKeys.forEach((key) => {
        errors["criteria_" + key] = "invalid";
      });
    }
    criteriaKeys.forEach((key) => {
      const rawValue = value.criteria && value.criteria[key];
      const rating = rawValue === "" || rawValue == null ? null : Number(rawValue);
      if (rating !== null && !isRating(rating)) errors["criteria_" + key] = "rating";
      if (value.status === "completed" && rating === null) errors["criteria_" + key] = "required";
    });
    if (value.status === "completed" && overallRating === null) errors.overallRating = "required";
    ["strengths", "areasForImprovement", "managerComments"].forEach((key) => {
      if (typeof value[key] !== "string") errors[key] = "invalid";
    });
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function cleanInput(input) {
    const overallRating = input.overallRating === "" || input.overallRating == null
      ? null
      : Number(input.overallRating);
    const criteria = {};
    criteriaKeys.forEach((key) => {
      const value = input.criteria[key];
      criteria[key] = value === "" || value == null ? null : Number(value);
    });
    return {
      employeeMockId: input.employeeMockId.trim(),
      evaluationDate: input.evaluationDate,
      evaluationPeriod: input.evaluationPeriod.trim(),
      overallRating,
      criteria,
      strengths: input.strengths.trim(),
      areasForImprovement: input.areasForImprovement.trim(),
      managerComments: input.managerComments.trim(),
      status: input.status
    };
  }

  function normalizedText(value) {
    return String(value || "").trim().toLocaleLowerCase();
  }

  function matchesFilters(record, employee, filters) {
    const search = normalizedText(filters.search);
    const rating = filters.rating ? Number(filters.rating) : null;
    return (!search
      || normalizedText(employee && employee.fullName).includes(search)
      || normalizedText(employee && employee.employeeCode).includes(search)
      || normalizedText(record.employeeMockId).includes(search))
      && (!filters.status || record.status === filters.status)
      && (!rating || record.overallRating === rating);
  }

  function summarize(records, employeesById) {
    let completed = 0;
    let drafts = 0;
    let ratingTotal = 0;
    let ratingCount = 0;
    records.forEach((record) => {
      if (record.status === "completed") {
        completed += 1;
        if (employeesById.has(record.employeeMockId) && isRating(record.overallRating)) {
          ratingTotal += record.overallRating;
          ratingCount += 1;
        }
      }
      if (record.status === "draft") drafts += 1;
    });
    return {
      totalEvaluations: records.length,
      completedEvaluations: completed,
      draftEvaluations: drafts,
      averageRating: ratingCount ? ratingTotal / ratingCount : null
    };
  }

  function createMockId(records) {
    let mockId;
    do {
      idSequence += 1;
      mockId = "demo-evaluation-" + Date.now().toString(36) + "-" + idSequence;
    } while (records.some((record) => record.mockId === mockId));
    return mockId;
  }

  async function ensureEmployeeExists(employeeMockId) {
    const employee = await window.HREmployerEmployeesService.getEmployee(employeeMockId);
    if (!employee) {
      throw createServiceError("The selected employee is no longer available.", "employee-not-found");
    }
    return employee;
  }

  async function mutate(change) {
    if (updatesInProgress.has("all")) {
      throw createServiceError("An evaluation update is already in progress.", "update-in-progress");
    }
    updatesInProgress.add("all");
    try {
      const defaults = await loadRecords();
      const state = readStoredRecords(defaults);
      const result = await change(state.records);
      validateRecords(state.records);
      writeStoredRecords(state);
      return copyRecord(result);
    } finally {
      updatesInProgress.delete("all");
    }
  }

  function findRecord(records, mockId) {
    const record = records.find((item) => item.mockId === mockId);
    if (!record) throw createServiceError("The evaluation could not be found.", "record-not-found");
    return record;
  }

  return {
    validateInput,

    async getEvaluationOverview(filters) {
      const [defaults, employeeOverview] = await Promise.all([
        loadRecords(),
        window.HREmployerEmployeesService.getEmployeeOverview({})
      ]);
      const records = readStoredRecords(defaults).records;
      const employees = employeeOverview.employees;
      const employeesById = new Map(employees.map((employee) => [employee.mockId, employee]));
      const criteria = filters || {};
      return {
        summary: summarize(records, employeesById),
        records: records
          .filter((record) => matchesFilters(record, employeesById.get(record.employeeMockId), criteria))
          .map(copyRecord),
        employees,
        unmatchedRecords: records
          .filter((record) => !employeesById.has(record.employeeMockId))
          .map(copyRecord)
      };
    },

    async getEvaluation(mockId) {
      const defaults = await loadRecords();
      const record = readStoredRecords(defaults).records.find((item) => item.mockId === mockId);
      return record ? copyRecord(record) : null;
    },

    async createEvaluation(input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The evaluation form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutate(async (records) => {
        await ensureEmployeeExists(values.employeeMockId);
        const record = { mockId: createMockId(records), ...values };
        records.push(record);
        return record;
      });
    },

    async updateEvaluation(mockId, input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The evaluation form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutate(async (records) => {
        const record = findRecord(records, mockId);
        if (values.employeeMockId !== record.employeeMockId) {
          await ensureEmployeeExists(values.employeeMockId);
        }
        Object.assign(record, values);
        return record;
      });
    },

    async deleteEvaluation(mockId) {
      return mutate((records) => {
        const record = findRecord(records, mockId);
        records.splice(records.indexOf(record), 1);
        return record;
      });
    }
  };
})();
