const employerLeaveMockUrl = new URL(
  "../mock/employer/leave-requests.json",
  document.currentScript.src
).href;

window.HREmployerLeaveService = (function () {
  const storageKey = "digitalHrEmployerLeaveRequests.demo.v1";
  const leaveTypes = ["annual", "sick", "unpaid", "other"];
  const statuses = ["pending", "approved", "rejected"];
  let dataPromise;
  let busy = false;
  let idSequence = 0;

  function serviceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T12:00:00");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function duration(start, end) {
    return Math.round((Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000) + 1;
  }

  function validateRecords(records) {
    if (!Array.isArray(records)) throw new Error("Leave request data must be an array.");
    const ids = new Set();
    records.forEach((record) => {
      if (!record || typeof record.mockId !== "string" || !record.mockId.trim() || ids.has(record.mockId)
        || typeof record.employeeMockId !== "string" || !record.employeeMockId.trim()
        || !leaveTypes.includes(record.leaveType) || !validDate(record.startDate) || !validDate(record.endDate)
        || record.endDate < record.startDate || record.numberOfDays !== duration(record.startDate, record.endDate)
        || typeof record.reason !== "string" || !record.reason.trim() || !validDate(record.requestDate)
        || !statuses.includes(record.status) || typeof record.reviewerComments !== "string"
        || (record.status === "rejected" && !record.reviewerComments.trim())) {
        throw new Error("A leave request record is incomplete or invalid.");
      }
      ids.add(record.mockId);
    });
    return records;
  }

  function load() {
    if (!dataPromise) {
      dataPromise = fetch(employerLeaveMockUrl).then((response) => {
        if (!response.ok) throw new Error("Unable to load leave request demo data (" + response.status + ").");
        return response.json();
      }).then((data) => {
        if (!data || data.presentationOnly !== true) throw new Error("Leave demo data must be marked presentation-only.");
        validateRecords(data.requests);
        return data.requests.map((record) => ({ ...record }));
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
      throw serviceError("Leave browser storage is unavailable.", "storage-unavailable");
    }
    if (raw === null) return { presentationOnly: true, requests: defaults.map((record) => ({ ...record })) };
    let state;
    try { state = JSON.parse(raw); } catch (error) {
      throw serviceError("Leave browser storage contains invalid data.", "invalid-storage-data");
    }
    try {
      if (!state || state.presentationOnly !== true) throw new Error("Missing demo marker.");
      validateRecords(state.requests);
    } catch (error) {
      throw serviceError("Leave browser storage has an invalid structure.", "invalid-storage-data");
    }
    return { presentationOnly: true, requests: state.requests.map((record) => ({ ...record })) };
  }

  function write(state) {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (error) {
      throw serviceError("Leave changes could not be saved in this browser.", "storage-unavailable");
    }
  }

  function validateInput(input) {
    const value = input || {};
    const errors = {};
    if (typeof value.employeeMockId !== "string" || !value.employeeMockId.trim()) errors.employeeMockId = "required";
    if (!leaveTypes.includes(value.leaveType)) errors.leaveType = "required";
    if (!validDate(value.startDate)) errors.startDate = "date";
    if (!validDate(value.endDate)) errors.endDate = "date";
    else if (validDate(value.startDate) && value.endDate < value.startDate) errors.endDate = "range";
    if (typeof value.reason !== "string" || !value.reason.trim()) errors.reason = "required";
    if (!validDate(value.requestDate)) errors.requestDate = "date";
    if (!statuses.includes(value.status)) errors.status = "invalid";
    if (typeof value.reviewerComments !== "string") errors.reviewerComments = "invalid";
    if (value.status === "rejected" && !String(value.reviewerComments || "").trim()) errors.reviewerComments = "rejection";
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function clean(input) {
    return {
      employeeMockId: input.employeeMockId.trim(),
      leaveType: input.leaveType,
      startDate: input.startDate,
      endDate: input.endDate,
      numberOfDays: duration(input.startDate, input.endDate),
      reason: input.reason.trim(),
      requestDate: input.requestDate,
      status: input.status,
      reviewerComments: input.reviewerComments.trim()
    };
  }

  async function mutate(action) {
    if (busy) throw serviceError("A leave request update is in progress.", "update-in-progress");
    busy = true;
    try {
      const state = read(await load());
      const result = await action(state.requests);
      validateRecords(state.requests);
      write(state);
      return { ...result };
    } finally { busy = false; }
  }

  async function ensureEmployee(id) {
    if (!await window.HREmployerEmployeesService.getEmployee(id)) {
      throw serviceError("The selected employee is no longer available.", "employee-not-found");
    }
  }

  function matches(record, employee, filters) {
    const search = String(filters.search || "").trim().toLocaleLowerCase();
    return (!search || String(employee && employee.fullName || record.employeeMockId).toLocaleLowerCase().includes(search)
      || String(employee && employee.employeeCode || "").toLocaleLowerCase().includes(search))
      && (!filters.status || record.status === filters.status)
      && (!filters.leaveType || record.leaveType === filters.leaveType)
      && (!filters.fromDate || record.startDate >= filters.fromDate)
      && (!filters.toDate || record.endDate <= filters.toDate);
  }

  function find(records, id) {
    const record = records.find((item) => item.mockId === id);
    if (!record) throw serviceError("The leave request could not be found.", "record-not-found");
    return record;
  }

  function summarize(records) {
    return records.reduce((result, record) => {
      result.totalRequests += 1;
      result[record.status] += 1;
      return result;
    }, { totalRequests: 0, pending: 0, approved: 0, rejected: 0 });
  }

  function newId(records) {
    let id;
    do { idSequence += 1; id = "demo-leave-" + Date.now().toString(36) + "-" + idSequence; }
    while (records.some((record) => record.mockId === id));
    return id;
  }

  return {
    validateInput,
    calculateDuration: duration,
    async getOverview(filters) {
      const [defaults, employeeOverview] = await Promise.all([
        load(), window.HREmployerEmployeesService.getEmployeeOverview({})
      ]);
      const records = read(defaults).requests;
      const employeesById = new Map(employeeOverview.employees.map((employee) => [employee.mockId, employee]));
      return {
        summary: summarize(records),
        requests: records.filter((record) => matches(record, employeesById.get(record.employeeMockId), filters || {}))
          .map((record) => ({ ...record })),
        employees: employeeOverview.employees,
        unmatchedRequests: records.filter((record) => !employeesById.has(record.employeeMockId))
          .map((record) => ({ ...record }))
      };
    },
    async getRequest(id) {
      return read(await load()).requests.find((record) => record.mockId === id) || null;
    },
    async createRequest(input) {
      const validation = validateInput(input);
      if (!validation.valid) throw serviceError("The leave request form is invalid.", "invalid-input");
      const values = clean(input);
      return mutate(async (records) => {
        await ensureEmployee(values.employeeMockId);
        const request = { mockId: newId(records), ...values };
        records.push(request);
        return request;
      });
    },
    async updateRequest(id, input) {
      const validation = validateInput(input);
      if (!validation.valid) throw serviceError("The leave request form is invalid.", "invalid-input");
      const values = clean(input);
      return mutate(async (records) => {
        const request = find(records, id);
        if (request.status !== "pending") throw serviceError("Only pending requests can be edited.", "not-pending");
        if (values.employeeMockId !== request.employeeMockId) await ensureEmployee(values.employeeMockId);
        Object.assign(request, values);
        return request;
      });
    },
    async reviewRequest(id, status, reviewerComments) {
      if (!["approved", "rejected"].includes(status)) throw serviceError("Invalid leave decision.", "invalid-input");
      if (status === "rejected" && !String(reviewerComments || "").trim()) {
        throw serviceError("A rejection reason is required.", "rejection-reason-required");
      }
      return mutate((records) => {
        const request = find(records, id);
        if (request.status !== "pending") throw serviceError("Only pending requests can be reviewed.", "not-pending");
        request.status = status;
        request.reviewerComments = String(reviewerComments || "").trim();
        return request;
      });
    },
    async deleteRequest(id) {
      return mutate((records) => {
        const request = find(records, id);
        records.splice(records.indexOf(request), 1);
        return request;
      });
    }
  };
})();
