const employerPositionsMockUrl = new URL(
  "../mock/employer/positions.json",
  document.currentScript.src
).href;

window.HREmployerPositionsService = (function () {
  const storageKey = "digitalHrEmployerPositions.demo.v1";
  const validStatuses = ["active", "inactive"];
  const updatesInProgress = new Set();
  let positionsDataPromise;
  let idSequence = 0;

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function copyPositions(positions) {
    return positions.map((position) => ({ ...position }));
  }

  function isValidDate(value) {
    return typeof value === "string"
      && /^\d{4}-\d{2}-\d{2}$/.test(value)
      && !Number.isNaN(Date.parse(value + "T12:00:00"));
  }

  function validateRecords(positions) {
    if (!Array.isArray(positions)) {
      throw new Error("Employer position records must be an array.");
    }

    const identifiers = new Set();
    const codes = new Set();
    positions.forEach((position) => {
      if (
        !position
        || typeof position.mockId !== "string"
        || !position.mockId.trim()
        || identifiers.has(position.mockId)
        || typeof position.title !== "string"
        || !position.title.trim()
        || typeof position.code !== "string"
        || !position.code.trim()
        || codes.has(position.code.trim().toLocaleUpperCase())
        || typeof position.departmentMockId !== "string"
        || !position.departmentMockId.trim()
        || typeof position.description !== "string"
        || !validStatuses.includes(position.status)
        || !isValidDate(position.createdAt)
      ) {
        throw new Error("An Employer position record is incomplete or invalid.");
      }

      identifiers.add(position.mockId);
      codes.add(position.code.trim().toLocaleUpperCase());
    });

    return positions;
  }

  function validateDemoData(data) {
    if (!data || data.presentationOnly !== true) {
      throw new Error("Employer position demo data must be marked presentation-only.");
    }
    return validateRecords(data.positions);
  }

  function loadPositions() {
    if (!positionsDataPromise) {
      positionsDataPromise = fetch(employerPositionsMockUrl)
        .then((response) => {
          if (!response.ok) {
            throw new Error("Unable to load Employer position demo data (" + response.status + ").");
          }
          return response.json();
        })
        .then(validateDemoData)
        .catch((error) => {
          positionsDataPromise = undefined;
          throw error;
        });
    }
    return positionsDataPromise;
  }

  function readStoredPositions(defaults) {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw createServiceError("Employer position demo storage is unavailable.", "storage-unavailable");
    }

    if (raw === null) {
      return { presentationOnly: true, positions: copyPositions(defaults) };
    }

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError("Employer position demo storage contains invalid data.", "invalid-storage-data");
    }

    try {
      if (!state || state.presentationOnly !== true) {
        throw new Error("Invalid presentation-only marker.");
      }
      validateRecords(state.positions);
    } catch (error) {
      throw createServiceError("Employer position demo storage has an invalid structure.", "invalid-storage-data");
    }

    return state;
  }

  function writeStoredPositions(state) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createServiceError("Employer position changes could not be saved in this browser.", "storage-unavailable");
    }
  }

  function validateInput(input) {
    const value = input || {};
    const errors = {};
    if (typeof value.title !== "string" || !value.title.trim()) errors.title = "required";
    if (typeof value.code !== "string" || !value.code.trim()) errors.code = "required";
    if (typeof value.departmentMockId !== "string" || !value.departmentMockId.trim()) {
      errors.department = "required";
    }
    if (typeof value.description !== "string") errors.description = "invalid";
    if (!validStatuses.includes(value.status)) errors.status = "invalid";
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function cleanInput(input) {
    return {
      title: input.title.trim(),
      code: input.code.trim().toLocaleUpperCase(),
      departmentMockId: input.departmentMockId.trim(),
      description: input.description.trim(),
      status: input.status
    };
  }

  function ensureUniqueCode(positions, code, exceptId) {
    const normalized = String(code || "").trim().toLocaleUpperCase();
    if (positions.some((position) => (
      position.mockId !== exceptId
      && position.code.trim().toLocaleUpperCase() === normalized
    ))) {
      throw createServiceError("Position codes must be unique for this demo company.", "duplicate-code");
    }
  }

  function validateDepartmentList(departments) {
    if (!Array.isArray(departments)) {
      throw new Error("The Employer Departments service returned invalid records.");
    }
    const identifiers = new Set();
    departments.forEach((department) => {
      if (
        !department
        || typeof department.mockId !== "string"
        || !department.mockId.trim()
        || identifiers.has(department.mockId)
        || typeof department.name !== "string"
        || !department.name.trim()
        || !validStatuses.includes(department.status)
      ) {
        throw new Error("The Employer Departments service returned an invalid department.");
      }
      identifiers.add(department.mockId);
    });
    return departments;
  }

  async function loadDepartmentSnapshot() {
    try {
      const overview = await window.HREmployerDepartmentsService.getDepartmentOverview();
      return {
        departments: validateDepartmentList(overview && overview.departments),
        unavailable: false
      };
    } catch (error) {
      return { departments: [], unavailable: true };
    }
  }

  async function requireActiveDepartment(departmentMockId) {
    let snapshot;
    try {
      const overview = await window.HREmployerDepartmentsService.getDepartmentOverview();
      snapshot = {
        departments: validateDepartmentList(overview && overview.departments),
        unavailable: false
      };
    } catch (error) {
      throw createServiceError(
        "The Employer Departments service is unavailable.",
        "department-service-unavailable"
      );
    }

    const department = snapshot.departments.find((item) => item.mockId === departmentMockId);
    if (!department) {
      throw createServiceError("The selected Employer department does not exist.", "department-missing");
    }
    if (department.status !== "active") {
      throw createServiceError("The selected Employer department is inactive.", "department-inactive");
    }
    return department;
  }

  async function mutatePositions(lockKey, change) {
    if (updatesInProgress.has(lockKey)) {
      throw createServiceError("This position is already being updated.", "update-in-progress");
    }

    updatesInProgress.add(lockKey);
    try {
      const defaults = await loadPositions();
      const state = readStoredPositions(defaults);
      const result = await change(state.positions);
      validateRecords(state.positions);
      writeStoredPositions(state);
      return { ...result };
    } finally {
      updatesInProgress.delete(lockKey);
    }
  }

  function findPosition(positions, mockId) {
    const position = positions.find((item) => item.mockId === mockId);
    if (!position) {
      throw createServiceError("The Employer position could not be found.", "position-not-found");
    }
    return position;
  }

  function createMockId(positions) {
    let mockId;
    do {
      idSequence += 1;
      mockId = "demo-position-" + Date.now().toString(36) + "-" + idSequence;
    } while (positions.some((position) => position.mockId === mockId));
    return mockId;
  }

  function joinDepartment(position, departmentsById, departmentsUnavailable) {
    const department = departmentsById.get(position.departmentMockId);
    return {
      ...position,
      department: department
        ? { mockId: department.mockId, name: department.name, status: department.status }
        : null,
      departmentResolution: departmentsUnavailable
        ? "unavailable"
        : department ? "available" : "missing"
    };
  }

  function summarize(positions, departments, departmentsUnavailable) {
    const departmentsById = new Map(departments.map((department) => [department.mockId, department]));
    const departmentsWithPositions = new Set(
      positions
        .filter((position) => departmentsById.has(position.departmentMockId))
        .map((position) => position.departmentMockId)
    );
    const summary = positions.reduce((result, position) => {
      result.totalPositions += 1;
      if (position.status === "active") result.activePositions += 1;
      if (position.status === "inactive") result.inactivePositions += 1;
      return result;
    }, { totalPositions: 0, activePositions: 0, inactivePositions: 0 });
    summary.departmentsWithPositions = departmentsUnavailable ? null : departmentsWithPositions.size;
    return summary;
  }

  function matchesFilters(position, filters) {
    const search = String(filters.search || "").trim().toLocaleLowerCase();
    return (!search
      || position.title.toLocaleLowerCase().includes(search)
      || position.code.toLocaleLowerCase().includes(search))
      && (!filters.status || position.status === filters.status)
      && (!filters.departmentMockId || position.departmentMockId === filters.departmentMockId);
  }

  async function getContext(positions) {
    const snapshot = await loadDepartmentSnapshot();
    const departmentsById = new Map(snapshot.departments.map((department) => [department.mockId, department]));
    const joinedPositions = positions.map((position) => (
      joinDepartment(position, departmentsById, snapshot.unavailable)
    ));
    const inactiveDepartmentCount = snapshot.unavailable
      ? 0
      : joinedPositions.filter((position) => position.department && position.department.status === "inactive").length;
    const missingDepartmentCount = snapshot.unavailable
      ? 0
      : joinedPositions.filter((position) => !position.department).length;
    return {
      departments: snapshot.departments.map((department) => ({ ...department })),
      departmentsUnavailable: snapshot.unavailable,
      activeDepartments: snapshot.departments
        .filter((department) => department.status === "active")
        .map((department) => ({ ...department })),
      inactiveDepartmentCount,
      missingDepartmentCount,
      positions: joinedPositions
    };
  }

  return {
    validateInput,

    async getPositionOverview(filters) {
      const defaults = await loadPositions();
      const positions = readStoredPositions(defaults).positions;
      const context = await getContext(positions);
      const criteria = filters || {};
      return {
        summary: summarize(positions, context.departments, context.departmentsUnavailable),
        positions: context.positions.filter((position) => matchesFilters(position, criteria)),
        departments: context.departments,
        activeDepartments: context.activeDepartments,
        departmentsUnavailable: context.departmentsUnavailable,
        inactiveDepartmentCount: context.inactiveDepartmentCount,
        missingDepartmentCount: context.missingDepartmentCount,
        departmentFilterOptions: context.departments.map((department) => ({
          mockId: department.mockId,
          name: department.name,
          status: department.status
        })),
        hasActiveDepartments: context.activeDepartments.length > 0,
        hasDepartments: context.departments.length > 0
      };
    },

    async getPositionContext(mockId) {
      const defaults = await loadPositions();
      const positions = readStoredPositions(defaults).positions;
      const context = await getContext(positions);
      const position = context.positions.find((item) => item.mockId === mockId);
      return {
        position: position || null,
        departments: context.departments,
        activeDepartments: context.activeDepartments,
        departmentsUnavailable: context.departmentsUnavailable
      };
    },

    async createPosition(input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The Employer position form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutatePositions("create", async (positions) => {
        ensureUniqueCode(positions, values.code);
        await requireActiveDepartment(values.departmentMockId);
        const position = {
          mockId: createMockId(positions),
          ...values,
          createdAt: new Date().toISOString().slice(0, 10)
        };
        positions.push(position);
        return position;
      });
    },

    async updatePosition(mockId, input) {
      const validation = validateInput(input);
      if (!validation.valid) {
        throw createServiceError("The Employer position form contains invalid values.", "invalid-input");
      }
      const values = cleanInput(input);
      return mutatePositions(mockId, async (positions) => {
        const position = findPosition(positions, mockId);
        ensureUniqueCode(positions, values.code, mockId);
        await requireActiveDepartment(values.departmentMockId);
        Object.assign(position, values);
        return position;
      });
    },

    async setPositionStatus(mockId, status) {
      if (!validStatuses.includes(status)) {
        throw createServiceError("The Employer position status is invalid.", "invalid-status");
      }
      return mutatePositions(mockId, (positions) => {
        const position = findPosition(positions, mockId);
        if (position.status === status) {
          throw createServiceError("The Employer position already has this status.", "already-status");
        }
        position.status = status;
        return position;
      });
    },

    async deletePosition(mockId) {
      return mutatePositions(mockId, (positions) => {
        const index = positions.findIndex((position) => position.mockId === mockId);
        if (index < 0) {
          throw createServiceError("The Employer position could not be found.", "position-not-found");
        }
        return positions.splice(index, 1)[0];
      });
    }
  };
})();
