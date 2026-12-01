const employerWorkSchedulesMockUrl = new URL(
  "../mock/employer/work-schedules.json",
  document.currentScript.src
).href;
const employerWorkScheduleAssignmentsMockUrl = new URL(
  "../mock/employer/work-schedule-assignments.json",
  document.currentScript.src
).href;

window.HREmployerWorkSchedulesService = (function () {
  const schedulesStorageKey = "digitalHrEmployerWorkSchedules.demo.v1";
  const assignmentsStorageKey = "digitalHrEmployerWorkScheduleAssignments.demo.v1";
  const scheduleTypes = ["fixed", "flexible", "shift_based"];
  const scheduleStatuses = ["active", "inactive"];
  const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const updatesInProgress = new Set();
  let schedulesDataPromise;
  let assignmentsDataPromise;
  let idSequence = 0;

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function copySchedules(schedules) {
    return schedules.map((schedule) => ({
      ...schedule,
      workingDays: schedule.workingDays.slice()
    }));
  }

  function copyAssignments(assignments) {
    return assignments.map((assignment) => ({ ...assignment }));
  }

  function timeInMinutes(value) {
    if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
    const parts = value.split(":").map(Number);
    return parts[0] * 60 + parts[1];
  }

  function validateScheduleRecords(schedules) {
    if (!Array.isArray(schedules)) {
      throw new Error("Employer work schedules must be an array.");
    }

    const identifiers = new Set();
    const codes = new Set();
    schedules.forEach((schedule) => {
      const start = schedule && timeInMinutes(schedule.startTime);
      const end = schedule && timeInMinutes(schedule.endTime);
      const workingDays = schedule && schedule.workingDays;
      if (
        !schedule
        || typeof schedule.mockId !== "string"
        || !schedule.mockId.trim()
        || identifiers.has(schedule.mockId)
        || typeof schedule.scheduleName !== "string"
        || !schedule.scheduleName.trim()
        || typeof schedule.scheduleCode !== "string"
        || !schedule.scheduleCode.trim()
        || codes.has(schedule.scheduleCode.trim().toLocaleUpperCase())
        || !scheduleTypes.includes(schedule.scheduleType)
        || !Array.isArray(workingDays)
        || !workingDays.length
        || new Set(workingDays).size !== workingDays.length
        || workingDays.some((day) => !weekdays.includes(day))
        || start === null
        || end === null
        || end <= start
        || !Number.isInteger(schedule.breakDurationMinutes)
        || schedule.breakDurationMinutes < 0
        || schedule.breakDurationMinutes >= end - start
        || typeof schedule.description !== "string"
        || !scheduleStatuses.includes(schedule.status)
      ) {
        throw new Error("An Employer work schedule is incomplete or invalid.");
      }

      identifiers.add(schedule.mockId);
      codes.add(schedule.scheduleCode.trim().toLocaleUpperCase());
    });

    return schedules;
  }

  function validateAssignments(assignments) {
    if (!Array.isArray(assignments)) {
      throw new Error("Employer work schedule assignments must be an array.");
    }

    const employees = new Set();
    assignments.forEach((assignment) => {
      if (
        !assignment
        || typeof assignment.employeeMockId !== "string"
        || !assignment.employeeMockId.trim()
        || employees.has(assignment.employeeMockId)
        || typeof assignment.scheduleMockId !== "string"
        || !assignment.scheduleMockId.trim()
      ) {
        throw new Error("An Employer work schedule assignment is incomplete or duplicated.");
      }
      employees.add(assignment.employeeMockId);
    });

    return assignments;
  }

  function loadJson(url, label) {
    return fetch(url).then((response) => {
      if (!response.ok) {
        throw new Error("Unable to load " + label + " (" + response.status + ").");
      }
      return response.json();
    });
  }

  function loadSchedules() {
    if (!schedulesDataPromise) {
      schedulesDataPromise = loadJson(employerWorkSchedulesMockUrl, "Employer work schedule demo data")
        .then((data) => {
          if (!data || data.presentationOnly !== true) {
            throw new Error("Employer work schedule demo data must be marked presentation-only.");
          }
          return validateScheduleRecords(data.schedules);
        })
        .catch((error) => {
          schedulesDataPromise = undefined;
          throw error;
        });
    }
    return schedulesDataPromise;
  }

  function loadAssignments() {
    if (!assignmentsDataPromise) {
      assignmentsDataPromise = loadJson(
        employerWorkScheduleAssignmentsMockUrl,
        "Employer work schedule assignment demo data"
      ).then((data) => {
        if (!data || data.presentationOnly !== true) {
          throw new Error("Employer work schedule assignment data must be marked presentation-only.");
        }
        return validateAssignments(data.assignments);
      }).catch((error) => {
        assignmentsDataPromise = undefined;
        throw error;
      });
    }
    return assignmentsDataPromise;
  }

  function readStoredCollection(storageKey, defaults, property, validate, label) {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw createServiceError(label + " browser storage is unavailable.", "storage-unavailable");
    }

    if (raw === null) {
      return { presentationOnly: true, [property]: defaults.slice() };
    }

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError(label + " browser storage contains invalid data.", "invalid-storage-data");
    }

    try {
      if (!state || state.presentationOnly !== true) {
        throw new Error("Invalid presentation-only marker.");
      }
      validate(state[property]);
    } catch (error) {
      throw createServiceError(label + " browser storage has an invalid structure.", "invalid-storage-data");
    }

    return state;
  }

  function readStoredSchedules(defaults) {
    const state = readStoredCollection(
      schedulesStorageKey,
      copySchedules(defaults),
      "schedules",
      validateScheduleRecords,
      "Employer work schedule"
    );
    return { presentationOnly: true, schedules: copySchedules(state.schedules) };
  }

  function readStoredAssignments(defaults) {
    const state = readStoredCollection(
      assignmentsStorageKey,
      copyAssignments(defaults),
      "assignments",
      validateAssignments,
      "Employer work schedule assignment"
    );
    return { presentationOnly: true, assignments: copyAssignments(state.assignments) };
  }

  function writeStoredCollection(storageKey, state, label) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createServiceError(label + " changes could not be saved in this browser.", "storage-unavailable");
    }
  }

  async function getStoredState() {
    const [scheduleDefaults, assignmentDefaults] = await Promise.all([
      loadSchedules(),
      loadAssignments()
    ]);
    return {
      schedules: readStoredSchedules(scheduleDefaults).schedules,
      assignments: readStoredAssignments(assignmentDefaults).assignments
    };
  }

  async function withMutation(change) {
    if (updatesInProgress.has("all")) {
      throw createServiceError("Another work schedule update is in progress.", "update-in-progress");
    }

    updatesInProgress.add("all");
    try {
      return await change();
    } finally {
      updatesInProgress.delete("all");
    }
  }

  function normalizedText(value) {
    return String(value || "").trim().toLocaleLowerCase();
  }

  function matchesFilters(schedule, filters) {
    const search = normalizedText(filters.search);
    return (!search
      || normalizedText(schedule.scheduleName).includes(search)
      || normalizedText(schedule.scheduleCode).includes(search))
      && (!filters.status || schedule.status === filters.status)
      && (!filters.scheduleType || schedule.scheduleType === filters.scheduleType);
  }

  function summarize(schedules, assignments, employeeIds) {
    const summary = schedules.reduce((result, schedule) => {
      result.totalSchedules += 1;
      if (schedule.status === "active") result.activeSchedules += 1;
      if (schedule.status === "inactive") result.inactiveSchedules += 1;
      return result;
    }, {
      totalSchedules: 0,
      activeSchedules: 0,
      inactiveSchedules: 0,
      assignedEmployees: 0
    });
    summary.assignedEmployees = assignments
      .filter((assignment) => employeeIds.has(assignment.employeeMockId)).length;
    return summary;
  }

  function validateInput(input) {
    const value = input || {};
    const errors = {};
    const start = timeInMinutes(value.startTime);
    const end = timeInMinutes(value.endTime);

    if (typeof value.scheduleName !== "string" || !value.scheduleName.trim()) {
      errors.scheduleName = "required";
    }
    if (typeof value.scheduleCode !== "string" || !value.scheduleCode.trim()) {
      errors.scheduleCode = "required";
    }
    if (!scheduleTypes.includes(value.scheduleType)) errors.scheduleType = "invalid";
    if (!Array.isArray(value.workingDays) || value.workingDays.length === 0) {
      errors.workingDays = "required";
    } else if (
      new Set(value.workingDays).size !== value.workingDays.length
      || value.workingDays.some((day) => !weekdays.includes(day))
    ) {
      errors.workingDays = "invalid";
    }
    if (start === null) errors.startTime = "invalid";
    if (end === null) errors.endTime = "invalid";
    else if (start !== null && end <= start) errors.endTime = "range";
    if (
      !Number.isInteger(value.breakDurationMinutes)
      || value.breakDurationMinutes < 0
      || (start !== null && end !== null && value.breakDurationMinutes >= end - start)
    ) {
      errors.breakDurationMinutes = "invalid";
    }
    if (typeof value.description !== "string") errors.description = "invalid";
    if (!scheduleStatuses.includes(value.status)) errors.status = "invalid";
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function cleanInput(input) {
    return {
      scheduleName: input.scheduleName.trim(),
      scheduleCode: input.scheduleCode.trim().toLocaleUpperCase(),
      scheduleType: input.scheduleType,
      workingDays: input.workingDays.slice(),
      startTime: input.startTime,
      endTime: input.endTime,
      breakDurationMinutes: input.breakDurationMinutes,
      description: input.description.trim(),
      status: input.status
    };
  }

  function ensureUniqueCode(schedules, scheduleCode, exceptId) {
    const normalized = String(scheduleCode || "").trim().toLocaleUpperCase();
    if (schedules.some((schedule) => (
      schedule.mockId !== exceptId
      && schedule.scheduleCode.trim().toLocaleUpperCase() === normalized
    ))) {
      throw createServiceError("Work schedule codes must be unique.", "duplicate-code");
    }
  }

  function createMockId(schedules) {
    let mockId;
    do {
      idSequence += 1;
      mockId = "demo-work-schedule-" + Date.now().toString(36) + "-" + idSequence;
    } while (schedules.some((schedule) => schedule.mockId === mockId));
    return mockId;
  }

  function findSchedule(schedules, mockId) {
    const schedule = schedules.find((item) => item.mockId === mockId);
    if (!schedule) throw createServiceError("The work schedule could not be found.", "schedule-not-found");
    return schedule;
  }

  return {
    validateInput,

    async getScheduleOverview(filters) {
      const [state, employeeOverview] = await Promise.all([
        getStoredState(),
        window.HREmployerEmployeesService.getEmployeeOverview({})
      ]);
      const employeeIds = new Set(employeeOverview.employees.map((employee) => employee.mockId));
      const criteria = filters || {};
      return {
        summary: summarize(state.schedules, state.assignments, employeeIds),
        schedules: copySchedules(state.schedules.filter((schedule) => matchesFilters(schedule, criteria))),
        allSchedules: copySchedules(state.schedules),
        employees: employeeOverview.employees,
        assignments: copyAssignments(state.assignments),
        unmatchedAssignments: state.assignments.filter((assignment) => !employeeIds.has(assignment.employeeMockId))
      };
    },

    async getSchedule(mockId) {
      const defaults = await loadSchedules();
      const schedule = readStoredSchedules(defaults).schedules.find((item) => item.mockId === mockId);
      return schedule ? { ...schedule, workingDays: schedule.workingDays.slice() } : null;
    },

    async createSchedule(input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The work schedule form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return withMutation(async () => {
        const defaults = await loadSchedules();
        const state = readStoredSchedules(defaults);
        ensureUniqueCode(state.schedules, values.scheduleCode);
        const schedule = { mockId: createMockId(state.schedules), ...values };
        state.schedules.push(schedule);
        validateScheduleRecords(state.schedules);
        writeStoredCollection(schedulesStorageKey, state, "Work schedule");
        return { ...schedule, workingDays: schedule.workingDays.slice() };
      });
    },

    async updateSchedule(mockId, input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The work schedule form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return withMutation(async () => {
        const defaults = await loadSchedules();
        const state = readStoredSchedules(defaults);
        const schedule = findSchedule(state.schedules, mockId);
        ensureUniqueCode(state.schedules, values.scheduleCode, mockId);
        Object.assign(schedule, values);
        validateScheduleRecords(state.schedules);
        writeStoredCollection(schedulesStorageKey, state, "Work schedule");
        return { ...schedule, workingDays: schedule.workingDays.slice() };
      });
    },

    async setScheduleStatus(mockId, status) {
      if (!scheduleStatuses.includes(status)) {
        throw createServiceError("The requested work schedule status is invalid.", "invalid-input");
      }
      return withMutation(async () => {
        const defaults = await loadSchedules();
        const state = readStoredSchedules(defaults);
        const schedule = findSchedule(state.schedules, mockId);
        if (schedule.status === status) {
          throw createServiceError("The work schedule already has that status.", "status-unchanged");
        }
        schedule.status = status;
        writeStoredCollection(schedulesStorageKey, state, "Work schedule");
        return { ...schedule, workingDays: schedule.workingDays.slice() };
      });
    },

    async deleteSchedule(mockId) {
      return withMutation(async () => {
        const [scheduleDefaults, assignmentDefaults] = await Promise.all([
          loadSchedules(),
          loadAssignments()
        ]);
        const schedulesState = readStoredSchedules(scheduleDefaults);
        const assignmentsState = readStoredAssignments(assignmentDefaults);
        const schedule = findSchedule(schedulesState.schedules, mockId);
        const assignedCount = assignmentsState.assignments
          .filter((assignment) => assignment.scheduleMockId === mockId).length;
        if (assignedCount) {
          throw createServiceError("Work schedules with demo employee assignments cannot be deleted.", "assigned-employees");
        }
        schedulesState.schedules.splice(schedulesState.schedules.indexOf(schedule), 1);
        writeStoredCollection(schedulesStorageKey, schedulesState, "Work schedule");
        return { ...schedule, workingDays: schedule.workingDays.slice() };
      });
    },

    async setEmployeeSchedule(employeeMockId, scheduleMockId) {
      return withMutation(async () => {
        const employee = await window.HREmployerEmployeesService.getEmployee(employeeMockId);
        if (!employee) {
          throw createServiceError("The selected employee is no longer available.", "employee-not-found");
        }

        const [scheduleDefaults, assignmentDefaults] = await Promise.all([
          loadSchedules(),
          loadAssignments()
        ]);
        const schedulesState = readStoredSchedules(scheduleDefaults);
        const assignmentsState = readStoredAssignments(assignmentDefaults);
        const existingIndex = assignmentsState.assignments
          .findIndex((assignment) => assignment.employeeMockId === employeeMockId);

        if (scheduleMockId === null || scheduleMockId === "") {
          if (existingIndex >= 0) assignmentsState.assignments.splice(existingIndex, 1);
        } else {
          const schedule = findSchedule(schedulesState.schedules, scheduleMockId);
          if (schedule.status !== "active") {
            throw createServiceError("Only active work schedules can be assigned.", "inactive-schedule");
          }
          const assignment = { employeeMockId, scheduleMockId };
          if (existingIndex >= 0) assignmentsState.assignments[existingIndex] = assignment;
          else assignmentsState.assignments.push(assignment);
        }

        validateAssignments(assignmentsState.assignments);
        writeStoredCollection(assignmentsStorageKey, assignmentsState, "Work schedule assignment");
        return { ...employee };
      });
    },

    async removeUnmatchedAssignment(employeeMockId) {
      return withMutation(async () => {
        const employee = await window.HREmployerEmployeesService.getEmployee(employeeMockId);
        if (employee) {
          throw createServiceError("The employee still exists in the Employee Directory.", "assignment-not-unmatched");
        }

        const defaults = await loadAssignments();
        const state = readStoredAssignments(defaults);
        const index = state.assignments.findIndex(
          (assignment) => assignment.employeeMockId === employeeMockId
        );
        if (index < 0) {
          throw createServiceError("The unmatched employee assignment could not be found.", "assignment-not-found");
        }
        const [removed] = state.assignments.splice(index, 1);
        writeStoredCollection(assignmentsStorageKey, state, "Work schedule assignment");
        return { ...removed };
      });
    }
  };
})();
