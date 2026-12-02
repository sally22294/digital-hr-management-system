const databaseBaseUrl = new URL("../mock/database/", document.currentScript.src);

window.HRDatabaseDemoService = (function () {
  const storageKey = "digitalHrDatabaseDemo.demo.v1";
  const schemaVersion = 2;
  let definitionsPromise;
  const readOnlyTables = new Set(["PlatformAuditLogs", "AuditLogs"]);

  function allowsSafePlatformUserFields(tableName) {
    return tableName === "PlatformUsers";
  }

  function createError(code, message, details) {
    const error = new Error(message);
    error.code = code;
    error.details = details || null;
    return error;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  async function fetchJson(fileName) {
    const url = new URL(fileName, databaseBaseUrl);
    let response;
    try {
      response = await fetch(url);
    } catch (error) {
      throw createError(
        "fixture-load-failed",
        "Unable to load local database demo files. Serve the project over HTTP and verify schema.json and seed.json are available."
      );
    }
    if (!response.ok) {
      throw createError(
        "fixture-load-failed",
        "Unable to load the database demo fixture (" + response.status + ")."
      );
    }
    return response.json();
  }

  async function getDefinitions() {
    if (!definitionsPromise) {
      definitionsPromise = Promise.all([
        fetchJson("schema.json"),
        fetchJson("seed.json")
      ]).then(([schema, seed]) => {
        if (
          !schema
          || schema.presentationOnly !== true
          || !schema.tables
          || typeof schema.tables !== "object"
          || !seed
          || seed.presentationOnly !== true
          || !seed.tables
          || typeof seed.tables !== "object"
        ) {
          throw createError("invalid-fixture", "Database demo fixtures must be marked presentation-only.");
        }

        const tableNames = Object.keys(schema.tables);
        const seededNames = Object.keys(seed.tables);
        if (
          tableNames.length !== seededNames.length
          || tableNames.some((name) => !Array.isArray(seed.tables[name]))
          || seededNames.some((name) => !schema.tables[name])
        ) {
          throw createError("invalid-fixture", "Database demo fixtures do not match the documented entity list.");
        }

        const definitions = { schema, seed };
        validateState({ presentationOnly: true, tables: seed.tables }, definitions);
        return definitions;
      }).catch((error) => {
        definitionsPromise = undefined;
        throw error;
      });
    }
    return definitionsPromise;
  }

  function validateScalar(field, value, tableName) {
    if (value == null) return;
    const type = field.type;
    const invalid = () => {
      throw createError(
        "invalid-field-value",
        tableName + "." + field.name + " must match its documented " + type + " type."
      );
    };

    if (field.sensitive) {
      throw createError("sensitive-data-forbidden", "Sensitive authentication fields are not stored in browser demo data.");
    }
    if (type === "int" || type === "bigint" || type === "smallint" || type === "tinyint") {
      if (!Number.isSafeInteger(value)) invalid();
    } else if (type === "decimal") {
      if (typeof value !== "number" || !Number.isFinite(value)) invalid();
    } else if (type === "bit") {
      if (typeof value !== "boolean") invalid();
    } else if (type === "date") {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) invalid();
    } else if (type === "time") {
      if (typeof value !== "string" || !/^\d{2}:\d{2}(:\d{2})?$/.test(value)) invalid();
    } else if (type === "datetime2") {
      if (typeof value !== "string" || Number.isNaN(Date.parse(value))) invalid();
    } else if (type === "nvarchar" || type === "char") {
      if (typeof value !== "string") invalid();
    } else if (type !== "computed") {
      throw createError("unsupported-field-type", "Unsupported documented field type: " + type + ".");
    }
  }

  function validateState(state, definitions) {
    const schema = definitions.schema.tables;
    if (!state || state.presentationOnly !== true || !state.tables || typeof state.tables !== "object") {
      throw createError("invalid-storage", "Database demo storage has an invalid structure.");
    }

    const schemaNames = Object.keys(schema);
    if (
      schemaNames.some((name) => !Array.isArray(state.tables[name]))
      || Object.keys(state.tables).some((name) => !schema[name])
    ) {
      throw createError("invalid-storage", "Database demo storage does not match the documented entities.");
    }

    schemaNames.forEach((tableName) => {
      const table = schema[tableName];
      const keyValues = new Set();
      state.tables[tableName].forEach((row) => {
        if (!row || typeof row !== "object" || Array.isArray(row)) {
          throw createError("invalid-storage", tableName + " contains a malformed record.");
        }
        if (table.sensitive && !allowsSafePlatformUserFields(tableName)) {
          throw createError("sensitive-data-forbidden", tableName + " records are excluded from browser storage because they contain authentication fields.");
        }
        const allowed = new Set(table.columns.map((column) => column.name));
        const sensitiveFields = new Set(
          table.columns.filter((column) => column.sensitive).map((column) => column.name)
        );
        Object.keys(row).forEach((fieldName) => {
          if (!allowed.has(fieldName)) {
            throw createError("unknown-field", tableName + "." + fieldName + " is not a documented field.");
          }
          if (sensitiveFields.has(fieldName)) {
            throw createError("sensitive-data-forbidden", tableName + "." + fieldName + " is never stored in browser demo data.");
          }
        });
        table.columns.forEach((field) => {
          validateScalar(field, row[field.name], tableName);
          if (field.primaryKey && (row[field.name] == null || row[field.name] === "")) {
            throw createError("missing-primary-key", tableName + "." + field.name + " is required.");
          }
        });

        const keyValue = row[table.key];
        if (keyValues.has(keyValue)) {
          throw createError("duplicate-primary-key", tableName + "." + table.key + " must be unique.");
        }
        keyValues.add(keyValue);

        if (table.tenantScoped && row.CompanyID == null) {
          throw createError("missing-company-id", tableName + ".CompanyID is required for company-scoped records.");
        }

        Object.entries(table.references || {}).forEach(([fieldName, reference]) => {
          const value = row[fieldName];
          if (value == null) return;
          const targetTable = schema[reference.table];
          const target = state.tables[reference.table].find((item) => item[reference.key] === value);
          if (!target) {
            throw createError(
              "invalid-foreign-key",
              tableName + "." + fieldName + " does not reference an existing " + reference.table + " record."
            );
          }
          if (
            reference.sameCompany
            && row.CompanyID !== target.CompanyID
          ) {
            throw createError(
              "cross-company-reference",
              tableName + "." + fieldName + " cannot reference a record from another company."
            );
          }
          if (fieldName === "CompanyID" && reference.table === "Companies" && !targetTable) {
            throw createError("invalid-foreign-key", tableName + ".CompanyID must reference a company.");
          }
        });
      });
    });
  }

  function migrateLegacyField(row, tableName, oldName, newName) {
    if (!Object.prototype.hasOwnProperty.call(row, oldName)) return;
    if (
      Object.prototype.hasOwnProperty.call(row, newName)
      && row[oldName] !== row[newName]
    ) {
      throw createError(
        "invalid-storage-version",
        tableName + " contains conflicting legacy and documented fields. Browser data was left unchanged."
      );
    }
    if (!Object.prototype.hasOwnProperty.call(row, newName)) row[newName] = row[oldName];
    delete row[oldName];
  }

  function removeEmptyLegacyField(row, tableName, fieldName) {
    if (!Object.prototype.hasOwnProperty.call(row, fieldName)) return;
    if (row[fieldName] != null) {
      throw createError(
        "invalid-storage-version",
        tableName + "." + fieldName + " has data with no documented replacement. Browser data was left unchanged."
      );
    }
    delete row[fieldName];
  }

  function migrateSchemaV1State(state) {
    if (
      !state
      || state.presentationOnly !== true
      || !state.tables
      || typeof state.tables !== "object"
      || Array.isArray(state.tables)
    ) {
      throw createError("invalid-storage", "Database demo storage has an invalid structure.");
    }

    const migrated = clone(state);
    function updateRows(tableName, update) {
      const rows = migrated.tables[tableName];
      if (!Array.isArray(rows)) return;
      rows.forEach((row) => {
        if (row && typeof row === "object" && !Array.isArray(row)) update(row);
      });
    }

    updateRows("RolePermissions", (row) => {
      removeEmptyLegacyField(row, "RolePermissions", "AssignedByUserID");
    });
    updateRows("JobApplications", (row) => {
      migrateLegacyField(row, "JobApplications", "CVPath", "CVFilePath");
      removeEmptyLegacyField(row, "JobApplications", "CreatedAt");
    });
    updateRows("JobInterviews", (row) => {
      migrateLegacyField(row, "JobInterviews", "InterviewDate", "InterviewDateTime");
    });
    updateRows("JobOffers", (row) => {
      migrateLegacyField(row, "JobOffers", "ProposedBasicSalary", "ProposedSalary");
    });
    updateRows("AuditLogs", (row) => {
      if (typeof row.RecordID === "number") row.RecordID = String(row.RecordID);
    });

    migrated.schemaVersion = schemaVersion;
    return migrated;
  }

  async function readState(definitions) {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw createError("storage-unavailable", "Database demo storage is unavailable in this browser.");
    }
    if (raw === null) {
      return {
        presentationOnly: true,
        schemaVersion,
        tables: clone(definitions.seed.tables)
      };
    }

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createError("invalid-storage", "Database demo storage contains invalid JSON.");
    }
    if (!state || typeof state !== "object" || Array.isArray(state)) {
      throw createError("invalid-storage", "Database demo storage has an invalid structure.");
    }
    if (state.schemaVersion === 1) {
      state = migrateSchemaV1State(state);
      validateState(state, definitions);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(state));
      } catch (error) {
        throw createError("storage-unavailable", "Migrated database demo data could not be saved in this browser.");
      }
      return state;
    }
    if (state.schemaVersion !== schemaVersion) {
      throw createError("invalid-storage-version", "Database demo storage uses an unsupported schema version.");
    }
    validateState(state, definitions);
    return state;
  }

  function getTable(tableName, definitions) {
    const table = definitions.schema.tables[tableName];
    if (!table) throw createError("unknown-entity", "The requested documented entity does not exist: " + tableName + ".");
    return table;
  }

  function ensureWritable(tableName, table) {
    if (table.sensitive && !allowsSafePlatformUserFields(tableName)) {
      throw createError("sensitive-data-forbidden", tableName + " is not available in browser-local demo storage.");
    }
    if (table.readOnly || readOnlyTables.has(tableName)) {
      throw createError("read-only-entity", tableName + " is read-only.");
    }
  }

  function ensureCompanyAccess(tableName, table, row, context) {
    if (!context || context.companyId == null) {
      if (table.tenantScoped || (tableName === "Companies" && context && context.employerScope)) {
        throw createError("company-context-required", "Select a company before using this company-scoped data.");
      }
      return;
    }
    if (table.tenantScoped && row.CompanyID !== Number(context.companyId)) {
      throw createError("company-access-denied", "The record is outside the selected company scope.");
    }
    if (tableName === "Companies" && context.employerScope && row.CompanyID !== Number(context.companyId)) {
      throw createError("company-access-denied", "The company profile is outside the selected company scope.");
    }
  }

  function normalizeValue(field, value, tableName) {
    if (value === "" || value == null) return null;
    if (field.type === "int" || field.type === "bigint" || field.type === "smallint" || field.type === "tinyint") {
      const number = Number(value);
      if (!Number.isSafeInteger(number)) {
        throw createError("invalid-field-value", tableName + "." + field.name + " must be an integer.");
      }
      return number;
    }
    if (field.type === "decimal") {
      const number = Number(value);
      if (!Number.isFinite(number)) {
        throw createError("invalid-field-value", tableName + "." + field.name + " must be numeric.");
      }
      return number;
    }
    if (field.type === "bit") return value === true || value === "true";
    return String(value);
  }

  function validateForeignKeys(tableName, table, row, state, definitions) {
    Object.entries(table.references || {}).forEach(([fieldName, reference]) => {
      const value = row[fieldName];
      if (value == null) return;
      const target = state.tables[reference.table].find((item) => item[reference.key] === value);
      if (!target) {
        throw createError(
          "invalid-foreign-key",
          tableName + "." + fieldName + " must reference an existing " + reference.table + " record."
        );
      }
      if (reference.sameCompany && row.CompanyID !== target.CompanyID) {
        throw createError(
          "cross-company-reference",
          tableName + "." + fieldName + " cannot reference a record from another company."
        );
      }
    });
  }

  function persist(state, definitions) {
    validateState(state, definitions);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createError("storage-unavailable", "The database demo change could not be saved in this browser.");
    }
    return state;
  }

  async function transact(change) {
    const definitions = await getDefinitions();
    const state = clone(await readState(definitions));
    const result = change(state, definitions);
    persist(state, definitions);
    return result == null ? null : clone(result);
  }

  function getNextId(rows, key) {
    return rows.reduce((maximum, row) => Math.max(maximum, Number(row[key]) || 0), 0) + 1;
  }

  function findRow(tableName, keyValue, state, definitions, context) {
    const table = getTable(tableName, definitions);
    const row = state.tables[tableName].find((item) => item[table.key] === Number(keyValue));
    if (!row) throw createError("record-not-found", tableName + " record was not found.");
    ensureCompanyAccess(tableName, table, row, context);
    return row;
  }

  return {
    async getSchema() {
      const definitions = await getDefinitions();
      return clone(definitions.schema);
    },

    async getCompanies() {
      const definitions = await getDefinitions();
      const state = await readState(definitions);
      return clone(state.tables.Companies);
    },

    async getRows(tableName, context) {
      const definitions = await getDefinitions();
      const table = getTable(tableName, definitions);
      const state = await readState(definitions);
      let rows = state.tables[tableName];
      if (table.tenantScoped && context && context.companyId != null) {
        rows = rows.filter((row) => row.CompanyID === Number(context.companyId));
      }
      if (tableName === "Companies" && context && context.employerScope) {
        rows = rows.filter((row) => row.CompanyID === Number(context.companyId));
      }
      return clone(rows);
    },

    async createRecord(tableName, values, context) {
      return transact((state, definitions) => {
        const table = getTable(tableName, definitions);
        ensureWritable(tableName, table);
        if (tableName === "Companies" && context && context.employerScope) {
          throw createError("company-access-denied", "Employers cannot create another company.");
        }
        const source = values || {};
        const allowed = new Set(
          table.columns.filter((field) => !field.sensitive).map((column) => column.name)
        );
        const sensitiveFields = new Set(
          table.columns.filter((field) => field.sensitive).map((column) => column.name)
        );
        Object.keys(source).forEach((fieldName) => {
          if (sensitiveFields.has(fieldName)) {
            throw createError("sensitive-data-forbidden", tableName + "." + fieldName + " is never stored in browser demo data.");
          }
          if (!allowed.has(fieldName)) {
            throw createError("unknown-field", tableName + "." + fieldName + " is not a documented field.");
          }
          if (fieldName === table.key) {
            throw createError("primary-key-generated", tableName + "." + table.key + " is assigned by the demo service.");
          }
        });
        const row = {};
        table.columns.forEach((field) => {
          if (field.primaryKey || field.computed || field.sensitive) return;
          if (fieldNameIsCompanyId(field.name, table)) {
            row[field.name] = Number(context && context.companyId);
            return;
          }
          row[field.name] = normalizeValue(field, source[field.name], tableName);
        });

        if (table.tenantScoped) {
          if (!context || context.companyId == null) {
            throw createError("company-context-required", "A company must be selected for company-scoped records.");
          }
          const company = state.tables.Companies.find((item) => item.CompanyID === Number(context.companyId));
          if (!company) throw createError("company-not-found", "The selected company does not exist.");
        }

        row[table.key] = getNextId(state.tables[tableName], table.key);
        validateForeignKeys(tableName, table, row, state, definitions);
        state.tables[tableName].push(row);
        return row;
      });
    },

    async updateRecord(tableName, keyValue, values, context) {
      return transact((state, definitions) => {
        const table = getTable(tableName, definitions);
        ensureWritable(tableName, table);
        const row = findRow(tableName, keyValue, state, definitions, context);
        const source = values || {};
        const allowed = new Set(
          table.columns.filter((field) => !field.sensitive).map((column) => column.name)
        );
        const sensitiveFields = new Set(
          table.columns.filter((field) => field.sensitive).map((column) => column.name)
        );
        Object.keys(source).forEach((fieldName) => {
          if (sensitiveFields.has(fieldName)) {
            throw createError("sensitive-data-forbidden", tableName + "." + fieldName + " is never stored in browser demo data.");
          }
          if (!allowed.has(fieldName)) {
            throw createError("unknown-field", tableName + "." + fieldName + " is not a documented field.");
          }
          if (fieldName === table.key || fieldName === "CompanyID") {
            throw createError("immutable-field", tableName + "." + fieldName + " cannot be changed in this demo.");
          }
        });
        table.columns.forEach((field) => {
          if (field.primaryKey || field.computed || field.sensitive || field.name === "CompanyID") return;
          if (Object.prototype.hasOwnProperty.call(source, field.name)) {
            row[field.name] = normalizeValue(field, source[field.name], tableName);
          }
        });
        validateForeignKeys(tableName, table, row, state, definitions);
        return row;
      });
    },

    async markNotificationRead(keyValue, context) {
      return transact((state, definitions) => {
        const tableName = "Notifications";
        const table = getTable(tableName, definitions);
        ensureWritable(tableName, table);
        const row = findRow(tableName, keyValue, state, definitions, context);
        row.IsRead = true;
        row.ReadAt = new Date().toISOString();
        validateForeignKeys(tableName, table, row, state, definitions);
        return row;
      });
    },

    async deleteRecord(tableName, keyValue, context) {
      return transact((state, definitions) => {
        const table = getTable(tableName, definitions);
        ensureWritable(tableName, table);
        const row = findRow(tableName, keyValue, state, definitions, context);
        Object.entries(definitions.schema.tables).forEach(([childName, childTable]) => {
          Object.entries(childTable.references || {}).forEach(([fieldName, reference]) => {
            if (
              reference.table === tableName
              && state.tables[childName].some((child) => child[fieldName] === row[table.key])
            ) {
              throw createError("record-in-use", tableName + " cannot be deleted while related " + childName + " records exist.");
            }
          });
        });
        const index = state.tables[tableName].indexOf(row);
        state.tables[tableName].splice(index, 1);
        return row;
      });
    }
  };

  function fieldNameIsCompanyId(fieldName, table) {
    return fieldName === "CompanyID" && table.tenantScoped;
  }
})();
