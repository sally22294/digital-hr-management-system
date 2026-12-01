const employerAttendanceMockUrl = new URL(
  "../mock/employer/attendance.json",
  document.currentScript.src
).href;

window.HREmployerAttendanceService = (function () {
  const storageKey = "digitalHrEmployerAttendance.demo.v1";
  const statuses = ["present", "absent", "late", "half_day", "on_leave"];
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

  function timeInMinutes(value) {
    if (value === "") return null;
    if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return Number.NaN;
    const parts = value.split(":").map(Number);
    return parts[0] * 60 + parts[1];
  }

  function validateRecords(records) {
    if (!Array.isArray(records)) throw new Error("Employer attendance records must be an array.");
    const identifiers = new Set();
    const employeeDates = new Set();

    records.forEach((record) => {
      const checkIn = record && timeInMinutes(record.checkIn);
      const checkOut = record && timeInMinutes(record.checkOut);
      const employeeDate = record && record.employeeMockId + "|" + record.attendanceDate;
      if (
        !record
        || typeof record.mockId !== "string"
        || !record.mockId.trim()
        || identifiers.has(record.mockId)
        || typeof record.employeeMockId !== "string"
        || !record.employeeMockId.trim()
        || !isValidDate(record.attendanceDate)
        || typeof record.checkIn !== "string"
        || Number.isNaN(checkIn)
        || typeof record.checkOut !== "string"
        || Number.isNaN(checkOut)
        || (checkIn !== null && checkOut !== null && checkOut <= checkIn)
        || !statuses.includes(record.status)
        || typeof record.notes !== "string"
        || employeeDates.has(employeeDate)
      ) {
        throw new Error("An Employer attendance record is incomplete, duplicated, or invalid.");
      }
      identifiers.add(record.mockId);
      employeeDates.add(employeeDate);
    });

    return records;
  }

  function loadRecords() {
    if (!dataPromise) {
      dataPromise = fetch(employerAttendanceMockUrl)
        .then((response) => {
          if (!response.ok) {
            throw new Error("Unable to load Employer attendance demo data (" + response.status + ").");
          }
          return response.json();
        })
        .then((data) => {
          if (!data || data.presentationOnly !== true) {
            throw new Error("Employer attendance demo data must be marked presentation-only.");
          }
          validateRecords(data.records);
          return data.records.map((record) => ({ ...record }));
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
      throw createServiceError("Employer attendance browser storage is unavailable.", "storage-unavailable");
    }
    if (raw === null) return { presentationOnly: true, records: defaults.map((record) => ({ ...record })) };

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError("Employer attendance browser storage contains invalid data.", "invalid-storage-data");
    }
    try {
      if (!state || state.presentationOnly !== true) throw new Error("Invalid presentation-only marker.");
      validateRecords(state.records);
    } catch (error) {
      throw createServiceError("Employer attendance browser storage has an invalid structure.", "invalid-storage-data");
    }
    return { presentationOnly: true, records: state.records.map((record) => ({ ...record })) };
  }

  function writeStoredRecords(state) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createServiceError("Employer attendance changes could not be saved in this browser.", "storage-unavailable");
    }
  }

  function validateInput(input) {
    const value = input || {};
    const errors = {};
    const checkIn = timeInMinutes(value.checkIn);
    const checkOut = timeInMinutes(value.checkOut);

    if (typeof value.employeeMockId !== "string" || !value.employeeMockId.trim()) {
      errors.employeeMockId = "required";
    }
    if (!isValidDate(value.attendanceDate)) errors.attendanceDate = "date";
    if (typeof value.checkIn !== "string" || Number.isNaN(checkIn)) errors.checkIn = "time";
    if (typeof value.checkOut !== "string" || Number.isNaN(checkOut)) errors.checkOut = "time";
    if (checkIn !== null && checkOut !== null && checkOut <= checkIn) errors.checkOut = "range";
    if (!statuses.includes(value.status)) errors.status = "invalid";
    if (typeof value.notes !== "string") errors.notes = "invalid";
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function cleanInput(input) {
    return {
      employeeMockId: input.employeeMockId.trim(),
      attendanceDate: input.attendanceDate,
      checkIn: input.checkIn.trim(),
      checkOut: input.checkOut.trim(),
      status: input.status,
      notes: input.notes.trim()
    };
  }

  function normalizedText(value) {
    return String(value || "").trim().toLocaleLowerCase();
  }

  function matchesFilters(record, employee, filters) {
    const search = normalizedText(filters.search);
    return (!search
      || normalizedText(employee && employee.fullName).includes(search)
      || normalizedText(employee && employee.employeeCode).includes(search)
      || normalizedText(record.employeeMockId).includes(search))
      && (!filters.fromDate || record.attendanceDate >= filters.fromDate)
      && (!filters.toDate || record.attendanceDate <= filters.toDate)
      && (!filters.status || record.status === filters.status);
  }

  function summarize(records) {
    return records.reduce((summary, record) => {
      summary.totalRecords += 1;
      if (record.status === "present") summary.present += 1;
      if (record.status === "absent") summary.absent += 1;
      if (record.status === "late") summary.late += 1;
      return summary;
    }, { totalRecords: 0, present: 0, absent: 0, late: 0 });
  }

  function createMockId(records) {
    let mockId;
    do {
      idSequence += 1;
      mockId = "demo-attendance-" + Date.now().toString(36) + "-" + idSequence;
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
      throw createServiceError("An attendance update is already in progress.", "update-in-progress");
    }
    updatesInProgress.add("all");
    try {
      const defaults = await loadRecords();
      const state = readStoredRecords(defaults);
      const result = await change(state.records);
      validateRecords(state.records);
      writeStoredRecords(state);
      return { ...result };
    } finally {
      updatesInProgress.delete("all");
    }
  }

  function findRecord(records, mockId) {
    const record = records.find((item) => item.mockId === mockId);
    if (!record) throw createServiceError("The attendance record could not be found.", "record-not-found");
    return record;
  }

  function ensureUniqueEmployeeDate(records, input, exceptId) {
    if (records.some((record) => (
      record.mockId !== exceptId
      && record.employeeMockId === input.employeeMockId
      && record.attendanceDate === input.attendanceDate
    ))) {
      throw createServiceError("An attendance record already exists for this employee and date.", "duplicate-attendance");
    }
  }

  return {
    validateInput,

    async getAttendanceOverview(filters) {
      const [defaults, employeeOverview] = await Promise.all([
        loadRecords(),
        window.HREmployerEmployeesService.getEmployeeOverview({})
      ]);
      const records = readStoredRecords(defaults).records;
      const employees = employeeOverview.employees;
      const employeesById = new Map(employees.map((employee) => [employee.mockId, employee]));
      const criteria = filters || {};
      return {
        summary: summarize(records),
        records: records
          .filter((record) => matchesFilters(record, employeesById.get(record.employeeMockId), criteria))
          .map((record) => ({ ...record })),
        employees,
        unmatchedRecords: records
          .filter((record) => !employeesById.has(record.employeeMockId))
          .map((record) => ({ ...record }))
      };
    },

    async getAttendance(mockId) {
      const defaults = await loadRecords();
      const record = readStoredRecords(defaults).records.find((item) => item.mockId === mockId);
      return record ? { ...record } : null;
    },

    async createAttendance(input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The attendance form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutate(async (records) => {
        await ensureEmployeeExists(values.employeeMockId);
        ensureUniqueEmployeeDate(records, values);
        const record = { mockId: createMockId(records), ...values };
        records.push(record);
        return record;
      });
    },

    async updateAttendance(mockId, input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The attendance form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutate(async (records) => {
        const record = findRecord(records, mockId);
        if (values.employeeMockId !== record.employeeMockId) {
          await ensureEmployeeExists(values.employeeMockId);
        }
        ensureUniqueEmployeeDate(records, values, mockId);
        Object.assign(record, values);
        return record;
      });
    },

    async deleteAttendance(mockId) {
      return mutate((records) => {
        const record = findRecord(records, mockId);
        records.splice(records.indexOf(record), 1);
        return record;
      });
    }
  };
})();
