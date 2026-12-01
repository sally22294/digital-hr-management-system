const employerPayrollMockUrl = new URL(
  "../mock/employer/payroll.json",
  document.currentScript.src
).href;

window.HREmployerPayrollService = (function () {
  const storageKey = "digitalHrEmployerPayroll.demo.v1";
  const statuses = ["draft", "processing", "paid"];
  let dataPromise;
  let busy = false;
  let idSequence = 0;

  function serviceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function validDate(value) {
    if (!value) return true;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T12:00:00");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function validPeriod(value) {
    if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false;
    const year = Number(value.slice(0, 4));
    return year >= 2000 && year <= 2200;
  }

  function cents(value) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1000000000) return null;
    const result = Math.round(value * 100);
    return Math.abs(value * 100 - result) < 0.000001 ? result : null;
  }

  function validateRecords(records) {
    if (!Array.isArray(records)) throw new Error("Payroll records must be an array.");
    const ids = new Set();
    const employeePeriods = new Set();
    records.forEach((record) => {
      const basic = record && cents(record.basicSalary);
      const allowances = record && cents(record.allowances);
      const deductions = record && cents(record.deductions);
      const gross = record && cents(record.grossSalary);
      const net = record && cents(record.netSalary);
      const key = record && record.employeeMockId + "|" + record.period;
      if (!record || typeof record.mockId !== "string" || !record.mockId.trim() || ids.has(record.mockId)
        || typeof record.employeeMockId !== "string" || !record.employeeMockId.trim()
        || !validPeriod(record.period) || basic === null || allowances === null || deductions === null
        || gross === null || net === null || gross !== basic + allowances || net !== gross - deductions
        || deductions > gross || !statuses.includes(record.paymentStatus) || !validDate(record.paymentDate)
        || typeof record.notes !== "string" || employeePeriods.has(key)) {
        throw new Error("A payroll record is incomplete, duplicated, or invalid.");
      }
      if (record.paymentStatus === "paid" && !record.paymentDate) {
        throw new Error("Paid payroll records require a payment date.");
      }
      ids.add(record.mockId);
      employeePeriods.add(key);
    });
    return records;
  }

  function load() {
    if (!dataPromise) {
      dataPromise = fetch(employerPayrollMockUrl).then((response) => {
        if (!response.ok) throw new Error("Unable to load payroll demo data (" + response.status + ").");
        return response.json();
      }).then((data) => {
        if (!data || data.presentationOnly !== true || data.currencyCode !== "DCR") {
          throw new Error("Payroll demo data must declare its fictional currency and presentation-only status.");
        }
        validateRecords(data.records);
        return { currencyCode: data.currencyCode, records: data.records.map((record) => ({ ...record })) };
      }).catch((error) => {
        dataPromise = undefined;
        throw error;
      });
    }
    return dataPromise;
  }

  function read(defaults) {
    let raw;
    try { raw = localStorage.getItem(storageKey); } catch (error) {
      throw serviceError("Payroll browser storage is unavailable.", "storage-unavailable");
    }
    if (raw === null) return { presentationOnly: true, currencyCode: defaults.currencyCode, records: defaults.records.map((record) => ({ ...record })) };
    let state;
    try { state = JSON.parse(raw); } catch (error) {
      throw serviceError("Payroll browser storage contains invalid data.", "invalid-storage-data");
    }
    try {
      if (!state || state.presentationOnly !== true || state.currencyCode !== defaults.currencyCode) {
        throw new Error("Invalid demo marker or currency.");
      }
      validateRecords(state.records);
    } catch (error) {
      throw serviceError("Payroll browser storage has an invalid structure.", "invalid-storage-data");
    }
    return { presentationOnly: true, currencyCode: state.currencyCode, records: state.records.map((record) => ({ ...record })) };
  }

  function write(state) {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (error) {
      throw serviceError("Payroll changes could not be saved in this browser.", "storage-unavailable");
    }
  }

  function validateInput(input) {
    const value = input || {};
    const errors = {};
    if (typeof value.employeeMockId !== "string" || !value.employeeMockId.trim()) errors.employeeMockId = "required";
    if (!validPeriod(value.period)) errors.period = "period";
    ["basicSalary", "allowances", "deductions"].forEach((key) => {
      if (cents(value[key]) === null) errors[key] = "amount";
    });
    const basic = cents(value.basicSalary);
    const allowances = cents(value.allowances);
    const deductions = cents(value.deductions);
    if (basic !== null && allowances !== null && deductions !== null && deductions > basic + allowances) {
      errors.deductions = "exceeds-gross";
    }
    if (!statuses.includes(value.paymentStatus)) errors.paymentStatus = "status";
    if (!validDate(value.paymentDate)) errors.paymentDate = "date";
    if (value.paymentStatus === "paid" && !value.paymentDate) errors.paymentDate = "required";
    if (typeof value.notes !== "string") errors.notes = "invalid";
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function clean(input) {
    const basic = cents(Number(input.basicSalary)) / 100;
    const allowances = cents(Number(input.allowances)) / 100;
    const deductions = cents(Number(input.deductions)) / 100;
    const gross = Math.round((basic + allowances) * 100) / 100;
    return {
      employeeMockId: input.employeeMockId.trim(),
      period: input.period,
      basicSalary: basic,
      allowances,
      deductions,
      grossSalary: gross,
      netSalary: Math.round((gross - deductions) * 100) / 100,
      paymentStatus: input.paymentStatus,
      paymentDate: input.paymentDate,
      notes: input.notes.trim()
    };
  }

  async function mutate(action) {
    if (busy) throw serviceError("A payroll record update is in progress.", "update-in-progress");
    busy = true;
    try {
      const defaults = await load();
      const state = read(defaults);
      const result = await action(state.records);
      validateRecords(state.records);
      write(state);
      return { ...result };
    } finally { busy = false; }
  }

  async function ensureEmployee(id) {
    if (!await window.HREmployerEmployeesService.getEmployee(id)) {
      throw serviceError("The selected employee is no longer available.", "employee-not-found");
    }
  }

  function uniquePeriod(records, input, exceptId) {
    if (records.some((record) => record.mockId !== exceptId
      && record.employeeMockId === input.employeeMockId && record.period === input.period)) {
      throw serviceError("A payroll record already exists for this employee and period.", "duplicate-period");
    }
  }

  function matches(record, employee, filters) {
    const search = String(filters.search || "").trim().toLocaleLowerCase();
    return (!search || String(employee && employee.fullName || record.employeeMockId).toLocaleLowerCase().includes(search)
      || String(employee && employee.employeeCode || "").toLocaleLowerCase().includes(search))
      && (!filters.period || record.period === filters.period)
      && (!filters.paymentStatus || record.paymentStatus === filters.paymentStatus);
  }

  function summarize(records) {
    return records.reduce((result, record) => {
      result.totalRecords += 1;
      result.totalGrossSalary += record.grossSalary;
      result.totalDeductions += record.deductions;
      result.totalNetSalary += record.netSalary;
      return result;
    }, { totalRecords: 0, totalGrossSalary: 0, totalDeductions: 0, totalNetSalary: 0 });
  }

  function find(records, id) {
    const record = records.find((item) => item.mockId === id);
    if (!record) throw serviceError("The payroll record could not be found.", "record-not-found");
    return record;
  }

  function newId(records) {
    let id;
    do { idSequence += 1; id = "demo-payroll-" + Date.now().toString(36) + "-" + idSequence; }
    while (records.some((record) => record.mockId === id));
    return id;
  }

  return {
    currencyCode: "DCR",
    validateInput,
    calculateAmounts(input) {
      const values = clean({ ...input, employeeMockId: input.employeeMockId || "demo", period: input.period || "2026-01",
        paymentStatus: input.paymentStatus || "draft", paymentDate: input.paymentDate || "", notes: input.notes || "" });
      return { grossSalary: values.grossSalary, netSalary: values.netSalary };
    },
    async getOverview(filters) {
      const [defaults, employeeOverview] = await Promise.all([
        load(), window.HREmployerEmployeesService.getEmployeeOverview({})
      ]);
      const state = read(defaults);
      const employeesById = new Map(employeeOverview.employees.map((employee) => [employee.mockId, employee]));
      return {
        currencyCode: state.currencyCode,
        summary: summarize(state.records),
        records: state.records.filter((record) => matches(record, employeesById.get(record.employeeMockId), filters || {}))
          .map((record) => ({ ...record })),
        employees: employeeOverview.employees,
        unmatchedRecords: state.records.filter((record) => !employeesById.has(record.employeeMockId))
          .map((record) => ({ ...record })),
        periods: Array.from(new Set(state.records.map((record) => record.period))).sort().reverse()
      };
    },
    async getRecord(id) {
      const defaults = await load();
      return read(defaults).records.find((record) => record.mockId === id) || null;
    },
    async createRecord(input) {
      const validation = validateInput(input);
      if (!validation.valid) throw serviceError("The payroll form contains invalid values.", "invalid-input");
      const values = clean(input);
      return mutate(async (records) => {
        await ensureEmployee(values.employeeMockId);
        uniquePeriod(records, values);
        const record = { mockId: newId(records), ...values };
        records.push(record);
        return record;
      });
    },
    async updateRecord(id, input) {
      const validation = validateInput(input);
      if (!validation.valid) throw serviceError("The payroll form contains invalid values.", "invalid-input");
      const values = clean(input);
      return mutate(async (records) => {
        const record = find(records, id);
        if (values.employeeMockId !== record.employeeMockId) await ensureEmployee(values.employeeMockId);
        uniquePeriod(records, values, id);
        Object.assign(record, values);
        return record;
      });
    },
    async deleteRecord(id) {
      return mutate((records) => {
        const record = find(records, id);
        records.splice(records.indexOf(record), 1);
        return record;
      });
    }
  };
})();
