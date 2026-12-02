window.HRDatabaseModule = {
  mount(root, route) {
    if (!root || !route || !Array.isArray(route.entities)) {
      throw new Error("The database module requires a root element and configured entities.");
    }

    const entitySelect = root.querySelector("[data-database-entity]");
    const entityField = root.querySelector(".database-module__entity-field");
    const companyField = root.querySelector("[data-database-company-field]");
    const companySelect = root.querySelector("[data-database-company]");
    const addButton = root.querySelector("[data-database-add]");
    const filters = root.querySelector("[data-database-filters]");
    const tableHost = root.querySelector("[data-database-table]");
    const count = root.querySelector("[data-database-count]");
    const status = root.querySelector("[data-database-status]");
    const dialog = root.querySelector("[data-database-dialog]");
    let language = window.HRLocalization.getLanguage();
    const isEmployer = route.parentId === "employer";
    const employerCompanyId = Number(window.HRConfig.defaultDemoCompanyId || 1);
    const platformRoute = route.parentId === "super-admin" || route.id.indexOf("super-admin") === 0;
    let schema;
    let companies = [];
    let searchQuery = "";
    let statusFilter = route.registrationRequests ? "pending" : "";
    let notificationReadFilter = "";
    let notificationTypeFilter = "";
    let referenceFilters = {};
    let dateFilter = { field: "", from: "", to: "" };

    function translate(key, fallback) {
      const value = window.HRLocalization.translate(key);
      return value === key ? fallback : value;
    }

    function humanize(value) {
      return String(value)
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/ID\b/g, "ID")
        .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");
    }

    const arabicWords = {
      Company: "الشركة", Employee: "الموظف", Department: "القسم", Position: "الوظيفة",
      Branch: "الفرع", Work: "العمل", Schedule: "الجدول", Assignment: "التكليف",
      Attendance: "الحضور", Evaluation: "التقييم", Shortfall: "النقص",
      Decision: "القرار", Leave: "الإجازة", Balance: "الرصيد", Transaction: "المعاملة",
      Payroll: "الرواتب", Period: "الفترة", Salary: "الراتب", Component: "العنصر",
      Candidate: "المرشح", Application: "الطلب", Vacancy: "الشاغر", Interview: "المقابلة",
      Offer: "العرض", Project: "المشروع", Training: "التدريب", Course: "الدورة",
      Notification: "الإشعار", Audit: "التدقيق", Log: "السجل", Plan: "الخطة",
      Subscription: "الاشتراك", Invoice: "الفاتورة", Platform: "المنصة", User: "المستخدم",
      Role: "الدور", Permission: "الصلاحية", Code: "الرمز", Name: "الاسم",
      Type: "النوع", Status: "الحالة", Date: "التاريخ", Time: "الوقت",
      Start: "البداية", End: "النهاية", Created: "الإنشاء", Updated: "التحديث",
      Effective: "السريان", From: "من", To: "إلى", ID: "المعرّف", Is: "هل",
      Active: "نشط", Main: "رئيسي", Default: "افتراضي", Currency: "العملة",
      Email: "البريد الإلكتروني", Phone: "الهاتف", Address: "العنوان",
      Description: "الوصف", Notes: "ملاحظات", Reason: "السبب", Amount: "المبلغ",
      Total: "الإجمالي", Basic: "أساسي", Net: "الصافي", Paid: "مدفوع",
      Required: "مطلوب", Actual: "فعلي", Minutes: "دقائق", Days: "أيام",
      Hours: "ساعات", Read: "مقروء", Source: "المصدر", Reviewed: "المراجعة",
      Approved: "موافقة", Requested: "طلب", By: "بواسطة", At: "في",
      First: "الأول", Last: "الأخير", Gender: "الجنس", Birth: "الميلاد",
      National: "وطني", Hire: "التعيين", Employment: "التوظيف", Number: "الرقم",
      Address: "العنوان", Latitude: "خط العرض", Longitude: "خط الطول",
      Open: "الفتح", Closing: "الإغلاق", Requirements: "المتطلبات", Cover: "التغطية",
      Letter: "الرسالة", Hired: "الموظف المعين", Provider: "المزود",
      Score: "الدرجة", Certificate: "الشهادة", Issued: "صادر", ReadAt: "تاريخ القراءة",
      Monthly: "شهري", Price: "السعر", Maximum: "الحد الأقصى", Employees: "الموظفون",
      Branches: "الفروع", TimeZone: "المنطقة الزمنية", Allowed: "مسموح",
      Radius: "النطاق", Meters: "متر", Flexible: "مرن", Window: "النافذة",
      Daily: "يومي", Weekly: "أسبوعي", Break: "استراحة", Duration: "المدة",
      Week: "الأسبوع", Day: "اليوم", Working: "عمل", Shifts: "الورديات",
      Shift: "الوردية", Next: "التالي", Overtime: "إضافي", Shortage: "نقص",
      Early: "مبكر", Leave: "مغادرة", Evaluated: "التقييم", Evaluation: "التقييم",
      Reviewed: "تمت مراجعته", Request: "الطلب", StartDate: "تاريخ البداية",
      EndDate: "تاريخ النهاية", ReviewedBy: "مراجع بواسطة", Review: "المراجعة",
      Opening: "افتتاحي", Accrued: "مستحق", Adjusted: "معدل", Used: "مستخدم",
      BalanceYear: "سنة الرصيد", DaysChange: "تغيير الأيام", Payment: "الدفع",
      Allowances: "البدلات", Deductions: "الاستقطاعات", Calculation: "الحساب",
      Method: "الطريقة", Period: "الفترة", Vacancy: "الشاغر", Openings: "الفرص",
      Title: "العنوان", Location: "الموقع", Meeting: "الاجتماع", Link: "الرابط",
      Result: "النتيجة", Response: "الرد", Expiry: "الانتهاء", Proposed: "مقترح",
      RoleIn: "الدور في", Enrollment: "التسجيل", Completion: "الإكمال",
      Message: "الرسالة", Related: "مرتبط", Entity: "الكيان", IPAddress: "عنوان IP",
      Table: "الجدول", Record: "السجل", Old: "قديم", Values: "القيم",
      New: "جديد", Action: "الإجراء", ActionDate: "تاريخ الإجراء",
      PlatformRole: "دور المنصة", Failed: "فاشل", Login: "تسجيل الدخول",
      Attempts: "محاولات", Locked: "مقفل", Last: "آخر", Taxable: "خاضع للضريبة",
      Contract: "العقد", Annual: "سنوي", Allowance: "بدل", PaidAt: "تاريخ الدفع",
      Invoice: "الفاتورة", Amount: "المبلغ", CompanyStatus: "حالة الشركة"
    };

    const arabicFieldLabels = {
      CompanyID: "معرّف الشركة",
      CompanyName: "اسم الشركة",
      EmployeeID: "معرّف الموظف",
      EmployeeNumber: "الرقم الوظيفي",
      FirstName: "الاسم الأول",
      LastName: "اسم العائلة",
      NationalID: "رقم الهوية الوطنية",
      HireDate: "تاريخ التعيين",
      EmploymentStatus: "حالة التوظيف",
      CreatedAt: "تاريخ الإنشاء",
      DepartmentID: "معرّف القسم",
      DepartmentName: "اسم القسم",
      PositionName: "المسمى الوظيفي",
      BranchID: "معرّف الفرع",
      BranchName: "اسم الفرع",
      JobPositionID: "معرّف المسمى الوظيفي",
      JobVacancyID: "معرّف الشاغر الوظيفي",
      DateOfBirth: "تاريخ الميلاد",
      DayOfWeek: "يوم الأسبوع"
    };

    function labelFor(name) {
      const explicit = translate("databaseField" + name, "");
      if (explicit) return explicit;
      if (language === "ar" && arabicFieldLabels[name]) return arabicFieldLabels[name];
      const words = humanize(name).split(" ");
      if (language !== "ar") return words.join(" ");
      return words.map((word) => arabicWords[word] || word).join(" ");
    }

    function entityLabel(tableName) {
      return translate("databaseTable" + tableName, humanize(tableName));
    }

    function currentCompanyId() {
      return platformRoute && companySelect.value
        ? Number(companySelect.value)
        : employerCompanyId;
    }

    function contextFor(tableName) {
      const table = schema.tables[tableName];
      return {
        companyId: currentCompanyId(),
        employerScope: isEmployer && tableName === "Companies"
      };
    }

    function safePlatformUserTable(tableName) {
      return platformRoute && tableName === "PlatformUsers";
    }

    function isBlockedSensitiveTable(tableName, table) {
      return Boolean(table.sensitive && !safePlatformUserTable(tableName));
    }

    function isBackendProcedureEntity(tableName) {
      return isEmployer
        && Array.isArray(route.backendProcedureEntities)
        && route.backendProcedureEntities.includes(tableName);
    }

    function isDeferredEntity(tableName) {
      return isEmployer
        && Array.isArray(route.deferredEntities)
        && route.deferredEntities.includes(tableName);
    }

    function isEntityReadOnly(tableName, table) {
      return Boolean(
        route.readOnly
        || (isEmployer && route.id === "employer-notifications" && tableName === "Notifications")
        || table.readOnly
        || isBlockedSensitiveTable(tableName, table)
        || isBackendProcedureEntity(tableName)
        || isDeferredEntity(tableName)
        || (Array.isArray(route.readOnlyEntities) && route.readOnlyEntities.includes(tableName))
      );
    }

    function hasUnavailableSensitiveReference(tableName, table) {
      return isEmployer
        && route.id === "employer-access"
        && tableName === "UserRoles"
        && Object.values(table.references || {}).some((reference) => (
          schema.tables[reference.table] && schema.tables[reference.table].sensitive
        ));
    }

    function hasUnavailableAssignmentReferences(tableName, referenceData) {
      return isEmployer
        && tableName === "RolePermissions"
        && (
          !referenceData.options.RoleID
          || !referenceData.options.RoleID.length
          || !referenceData.options.PermissionID
          || !referenceData.options.PermissionID.length
        );
    }

    function canCreateOrEdit(tableName, table, referenceData) {
      return !isEntityReadOnly(tableName, table)
        && !hasUnavailableSensitiveReference(tableName, table)
        && !hasUnavailableAssignmentReferences(tableName, referenceData);
    }

    function canDelete(tableName, table) {
      if (isEntityReadOnly(tableName, table)) return false;
      if (isEmployer) {
        const policy = window.HRRouteConfig.employerDataPolicy;
        return Boolean(
          policy
          && Array.isArray(policy.deletableEntities)
          && policy.deletableEntities.includes(tableName)
        );
      }
      return !hasUnavailableSensitiveReference(tableName, table);
    }

    function visibleColumns(tableName, table) {
      const employerProtectedCandidateFields = new Set([
        "NationalID",
        "Email",
        "Phone",
        "Address"
      ]);
      return table.columns.filter((field) => (
        !field.sensitive
        && !(
          isEmployer
          && tableName === "Candidates"
          && employerProtectedCandidateFields.has(field.name)
        )
      ));
    }

    function currentTableName() {
      return entitySelect.value;
    }

    function setStatus(message, isError) {
      status.textContent = message || "";
      status.classList.toggle("database-module__status--error", Boolean(isError));
      status.setAttribute("role", isError ? "alert" : "status");
    }

    function errorMessage(error) {
      const errorKeys = {
        "fixture-load-failed": "databaseErrorFixtureLoadFailed",
        "storage-unavailable": "databaseErrorStorageUnavailable",
        "invalid-storage": "databaseErrorInvalidStorage",
        "invalid-storage-version": "databaseErrorInvalidStorageVersion",
        "sensitive-data-forbidden": "databaseErrorSensitiveDataForbidden",
        "invalid-foreign-key": "databaseErrorInvalidForeignKey",
        "invalid-field-value": "databaseErrorInvalidFieldValue",
        "cross-company-reference": "databaseErrorCrossCompanyReference",
        "record-in-use": "databaseErrorRecordInUse",
        "read-only-entity": "databaseErrorReadOnlyEntity",
        "company-access-denied": "databaseErrorCompanyAccessDenied",
        "company-context-required": "databaseErrorCompanyContextRequired",
        "company-not-found": "databaseErrorCompanyNotFound"
      };
      const key = errorKeys[error.code];
      return key ? translate(key, error.message) : error.message;
    }

    function formatValue(value, field) {
      if (value == null || value === "") return "";
      if (field.type === "bit") {
        return value ? translate("databaseYes", "Yes") : translate("databaseNo", "No");
      }
      if (field.type === "datetime2" && typeof value === "string") {
        return value.replace("T", " ");
      }
      return String(value);
    }

    function rowMatches(tableName, row, table, referenceData) {
      const query = searchQuery.trim().toLocaleLowerCase();
      const textMatches = !query || visibleColumns(tableName, table).some((field) => {
        const value = String(row[field.name] == null ? "" : row[field.name]).toLocaleLowerCase();
        const relatedValue = String(formatFieldValue(row, field, referenceData)).toLocaleLowerCase();
        return value.includes(query) || relatedValue.includes(query);
      });
      if (!textMatches) return false;
      if (isEmployer && tableName === "Notifications" && notificationReadFilter) {
        const isRead = Boolean(row.IsRead);
        if (notificationReadFilter === "read" && !isRead) return false;
        if (notificationReadFilter === "unread" && isRead) return false;
      }
      if (
        isEmployer
        && tableName === "Notifications"
        && notificationTypeFilter
        && String(row.NotificationType || "") !== notificationTypeFilter
      ) {
        return false;
      }
      const statusField = table.columns.find((field) => /Status$/.test(field.name));
      const statusMatches = !statusFilter || !statusField
        || String(row[statusField.name] || "").toLowerCase() === statusFilter.toLowerCase();
      const referencesMatch = Object.entries(referenceFilters).every(([fieldName, value]) => (
        !value || String(row[fieldName] == null ? "" : row[fieldName]) === value
      ));
      const dateMatches = !dateFilter.from && !dateFilter.to
        ? true
        : (() => {
          const value = row[dateFilter.field];
          if (value == null || value === "") return false;
          const date = String(value).slice(0, 10);
          return (!dateFilter.from || date >= dateFilter.from)
            && (!dateFilter.to || date <= dateFilter.to);
        })();
      return statusMatches && referencesMatch && dateMatches;
    }

    function updateRegistrationStatus(row, nextStatus) {
      const isApproval = nextStatus === "approved";
      window.HRFeedback.confirm({
        title: translate(
          isApproval ? "superAdminRequestApproveConfirmTitle" : "superAdminRequestRejectDialogTitle",
          isApproval ? "Approve company request?" : "Reject company request?"
        ),
        message: translate(
          isApproval ? "superAdminRequestApproveConfirmText" : "superAdminRequestRejectDialogText",
          (isApproval ? "Approve " : "Reject ") + row.CompanyName + "?"
        ).replace("{company}", row.CompanyName),
        cancelLabel: translate("cancelLabel", "Cancel"),
        confirmLabel: translate(
          isApproval ? "superAdminRequestApprove" : "superAdminRequestReject",
          isApproval ? "Approve" : "Reject"
        ),
        onConfirm: async () => {
          try {
            await window.HRSuperAdminCompaniesService.updateRequestStatus(
              row.CompanyID,
              nextStatus
            );
            await render();
            window.HRFeedback.showToast(
              translate(
                isApproval ? "superAdminRequestApproveSuccess" : "superAdminRequestRejectSuccess",
                "Company status updated."
              ).replace("{company}", row.CompanyName),
              { type: "success" }
            );
          } catch (error) {
            setStatus(errorMessage(error), true);
          }
        }
      });
    }

    function getRowLabel(tableName, row) {
      const table = schema.tables[tableName];
      const labelField = table.columns.find((field) => /Name$/.test(field.name))
        || table.columns.find((field) => /Code$/.test(field.name))
        || table.columns.find((field) => field.name !== table.key);
      return (row[labelField && labelField.name] || row[table.key]) + " (#" + row[table.key] + ")";
    }

    async function getReferenceOptions(tableName, fieldName) {
      const reference = schema.tables[tableName].references[fieldName];
      if (!reference) return [];
      const target = schema.tables[reference.table];
      if (target.sensitive) return [];
      const rows = await window.HRDatabaseDemoService.getRows(reference.table, {
        companyId: target.tenantScoped ? currentCompanyId() : null
      });
      return rows.map((row) => ({
        value: row[reference.key],
        label: getRowLabel(reference.table, row)
      }));
    }

    async function getReferenceData(tableName, table) {
      const options = {};
      const labels = {};
      if (!isEmployer) return { options, labels };
      const referenceFields = Object.entries(table.references || {})
        .filter(([fieldName, reference]) => (
          fieldName !== "CompanyID"
          && schema.tables[reference.table]
          && !schema.tables[reference.table].sensitive
        ));

      await Promise.all(referenceFields.map(async ([fieldName]) => {
        options[fieldName] = await getReferenceOptions(tableName, fieldName);
        labels[fieldName] = new Map(options[fieldName].map((option) => [
          String(option.value),
          option.label
        ]));
      }));

      return { options, labels };
    }

    function formatFieldValue(row, field, referenceData) {
      const referenceLabels = referenceData.labels[field.name];
      const value = row[field.name];
      if (referenceLabels && value != null && referenceLabels.has(String(value))) {
        return referenceLabels.get(String(value));
      }
      return formatValue(value, field);
    }

    async function createControl(tableName, field, value, disabled) {
      const id = "database-field-" + field.name;
      const common = {
        id,
        name: field.name,
        label: labelFor(field.name),
        value: value == null ? "" : value,
        disabled
      };

      if (field.sensitive || field.type === "computed" || field.primaryKey || field.name === "CompanyID") return null;
      if (field.type === "bit") {
        return window.HRFormFields.create({
          ...common,
          type: "select",
          placeholder: translate("databaseSelectValue", "Select a value"),
          options: [
            { value: "true", label: translate("databaseYes", "Yes") },
            { value: "false", label: translate("databaseNo", "No") }
          ],
          value: value == null ? "" : String(Boolean(value))
        });
      }

      const referenceOptions = await getReferenceOptions(tableName, field.name);
      if (schema.tables[tableName].references[field.name]) {
        return window.HRFormFields.create({
          ...common,
          type: "select",
          placeholder: translate("databaseSelectValue", "Select a value"),
          options: referenceOptions
        });
      }

      const types = {
        int: "number",
        bigint: "number",
        smallint: "number",
        tinyint: "number",
        decimal: "number",
        date: "date",
        time: "time",
        datetime2: "datetime-local"
      };
      const longText = /Description|Notes|Reason|Details|Requirements|CoverLetter|Message|Values/.test(field.name);
      const wrapper = window.HRFormFields.create({
        ...common,
        type: longText ? "textarea" : (types[field.type] || "text"),
      });
      const input = wrapper.querySelector("input");
      if (input && field.type === "decimal") input.step = "any";
      if (input && field.type === "datetime2" && input.value.length > 16) input.value = input.value.slice(0, 16);
      return wrapper;
    }

    async function openEditor(tableName, row) {
      const table = schema.tables[tableName];
      const form = document.createElement("form");
      const heading = document.createElement("h2");
      const fields = document.createElement("div");
      const actions = document.createElement("div");
      const cancel = document.createElement("button");
      const submit = document.createElement("button");
      form.className = "database-module__form";
      heading.textContent = row
        ? translate("databaseEditRecord", "Edit record") + ": " + entityLabel(tableName)
        : translate("databaseAddRecord", "Add record") + ": " + entityLabel(tableName);
      fields.className = "database-module__form-fields";
      actions.className = "ui-dialog__actions";
      cancel.type = "button";
      cancel.className = "ui-button ui-button--secondary";
      cancel.textContent = translate("databaseCancel", "Cancel");
      submit.type = "submit";
      submit.className = "ui-button ui-button--primary";
      submit.textContent = translate("databaseSave", "Save");

      for (const field of visibleColumns(tableName, table)) {
        const control = await createControl(tableName, field, row && row[field.name], false);
        if (control) fields.appendChild(control);
      }
      actions.append(cancel, submit);
      form.append(heading, fields, actions);
      dialog.replaceChildren(form);
      cancel.addEventListener("click", () => dialog.close());
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const values = {};
        new FormData(form).forEach((value, key) => {
          values[key] = value;
        });
        submit.disabled = true;
        try {
          if (row) {
            await window.HRDatabaseDemoService.updateRecord(
              tableName,
              row[table.key],
              values,
              contextFor(tableName)
            );
          } else {
            await window.HRDatabaseDemoService.createRecord(
              tableName,
              values,
              contextFor(tableName)
            );
          }
          dialog.close();
          setStatus(translate("databaseSaved", "The demo record was saved."), false);
          await render();
        } catch (error) {
          submit.disabled = false;
          setStatus(errorMessage(error), true);
        }
      });
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }

    async function employeeRelatedDetails(employee) {
      const employeeTable = schema.tables.Employees;
      const details = [];
      const positionReference = employeeTable.references.JobPositionID;
      let position = null;

      if (positionReference && employee.JobPositionID != null) {
        const positions = await window.HRDatabaseDemoService.getRows(
          positionReference.table,
          contextFor(positionReference.table)
        );
        position = positions.find((item) => (
          item[positionReference.key] === employee.JobPositionID
        )) || null;
        details.push({
          label: translate("databaseRelatedPosition", "Related position"),
          value: position
            ? getRowLabel(positionReference.table, position)
            : translate("databaseRelatedRecordUnavailable", "No linked record")
        });
      }

      const positionTable = positionReference && schema.tables[positionReference.table];
      const departmentReference = positionTable && positionTable.references.DepartmentID;
      if (departmentReference && position && position.DepartmentID != null) {
        const departments = await window.HRDatabaseDemoService.getRows(
          departmentReference.table,
          contextFor(departmentReference.table)
        );
        const department = departments.find((item) => (
          item[departmentReference.key] === position.DepartmentID
        ));
        details.push({
          label: translate("databaseRelatedDepartment", "Related department"),
          value: department
            ? getRowLabel(departmentReference.table, department)
            : translate("databaseRelatedRecordUnavailable", "No linked record")
        });
      }

      const assignmentsTable = schema.tables.EmployeeBranchAssignments;
      const employeeAssignmentReference = assignmentsTable
        && assignmentsTable.references.EmployeeID;
      const branchReference = assignmentsTable && assignmentsTable.references.BranchID;
      if (
        employeeAssignmentReference
        && employeeAssignmentReference.table === "Employees"
        && branchReference
      ) {
        const [assignments, branches] = await Promise.all([
          window.HRDatabaseDemoService.getRows(
            "EmployeeBranchAssignments",
            contextFor("EmployeeBranchAssignments")
          ),
          window.HRDatabaseDemoService.getRows(
            branchReference.table,
            contextFor(branchReference.table)
          )
        ]);
        const employeeAssignments = assignments.filter((item) => (
          item[employeeAssignmentReference.key] === employee[employeeTable.key]
        ));
        const branchValues = employeeAssignments.map((assignment) => {
          const branch = branches.find((item) => (
            item[branchReference.key] === assignment.BranchID
          ));
          const values = [];
          ["AssignmentType", "AssignmentStatus", "EffectiveFrom", "EffectiveTo"]
            .forEach((fieldName) => {
              if (assignment[fieldName] != null && assignment[fieldName] !== "") {
                values.push(labelFor(fieldName) + ": " + assignment[fieldName]);
              }
            });
          const branchName = branch
            ? getRowLabel(branchReference.table, branch)
            : translate("databaseRelatedRecordUnavailable", "No linked record");
          return values.length ? branchName + " (" + values.join(", ") + ")" : branchName;
        });
        details.push({
          label: translate("databaseRelatedBranches", "Recorded branch assignments"),
          value: branchValues.length
            ? branchValues.join("; ")
            : translate("databaseNoRelatedRecords", "No related records are available.")
        });
      }

      return details;
    }

    async function openRecordDetails(tableName, row, referenceData) {
      const table = schema.tables[tableName];
      const heading = document.createElement("h2");
      const details = document.createElement("dl");
      const actions = document.createElement("div");
      const close = document.createElement("button");
      heading.id = "database-record-detail-heading";
      heading.textContent = entityLabel(tableName) + " (#" + row[table.key] + ")";
      dialog.setAttribute("aria-labelledby", heading.id);
      details.className = "super-admin-company-dialog__details";
      visibleColumns(tableName, table).forEach((field) => {
        const term = document.createElement("dt");
        const description = document.createElement("dd");
        term.textContent = labelFor(field.name);
        description.textContent = formatFieldValue(row, field, referenceData);
        details.append(term, description);
      });
      if (isEmployer && tableName === "Employees") {
        const relatedDetails = await employeeRelatedDetails(row);
        relatedDetails.forEach((item) => {
          const term = document.createElement("dt");
          const description = document.createElement("dd");
          term.textContent = item.label;
          description.textContent = item.value;
          details.append(term, description);
        });
      }
      actions.className = "ui-dialog__actions";
      close.type = "button";
      close.className = "ui-button ui-button--secondary";
      close.textContent = translate("databaseClose", "Close");
      close.addEventListener("click", () => dialog.close());
      actions.appendChild(close);
      const content = [heading, details];
      if (isEmployer && tableName === "Attendance") {
        const note = document.createElement("p");
        note.className = "database-module__note";
        note.textContent = translate(
          "databaseLocationNotVerified",
          "Recorded coordinates are not GPS-verified by this demo."
        );
        content.push(note);
      }
      content.push(actions);
      dialog.replaceChildren(...content);
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }

    function createFilterField(label, control) {
      const wrapper = document.createElement("label");
      const caption = document.createElement("span");
      wrapper.className = "database-module__filter-field";
      caption.textContent = label;
      wrapper.append(caption, control);
      return wrapper;
    }

    function defaultDateField(dateFields) {
      const preferredNames = [
        "AttendanceDate",
        "WorkDate",
        "PeriodStartDate",
        "StartDate",
        "EffectiveFrom",
        "RequestDate",
        "HireDate",
        "PaymentDate",
        "AssignedAt",
        "DecidedAt",
        "CreatedAt"
      ];
      const preferred = preferredNames
        .map((name) => dateFields.find((field) => field.name === name))
        .find((field) => Boolean(field));
      const fallback = dateFields.find((field) => field.name !== "DateOfBirth")
        || dateFields[0];
      return (preferred || fallback).name;
    }

    async function renderFilters(tableName, rows, table, referenceData) {
      filters.replaceChildren();
      const search = document.createElement("input");
      search.type = "search";
      search.className = "form-field__control";
      search.placeholder = translate("databaseSearchPlaceholder", "Search these records");
      search.setAttribute("aria-label", translate("databaseSearchLabel", "Search records"));
      search.value = searchQuery;
      search.addEventListener("input", () => {
        searchQuery = search.value;
        renderTable(tableName, rows, table, referenceData);
      });
      filters.appendChild(search);

      const statusField = table.columns.find((field) => /Status$/.test(field.name));
      if (statusField) {
        const options = Array.from(new Set(rows
          .map((row) => row[statusField.name])
          .filter((value) => value != null && value !== "")))
          .sort((left, right) => String(left).localeCompare(String(right)));
        const select = document.createElement("select");
        select.className = "form-field__control";
        select.setAttribute("aria-label", labelFor(statusField.name));
        const allOption = document.createElement("option");
        allOption.value = "";
        allOption.textContent = translate("databaseAllStatuses", "All statuses");
        select.appendChild(allOption);
        options.forEach((value) => {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = value;
          select.appendChild(option);
        });
        select.value = statusFilter;
        select.addEventListener("change", () => {
          statusFilter = select.value;
          renderTable(tableName, rows, table, referenceData);
        });
        filters.appendChild(select);
      }

      if (isEmployer && tableName === "Notifications") {
        const readSelect = document.createElement("select");
        readSelect.className = "form-field__control";
        readSelect.setAttribute("aria-label", translate("databaseReadState", "Read state"));
        [
          ["", translate("databaseAllReadStates", "All read states")],
          ["unread", translate("databaseUnread", "Unread")],
          ["read", translate("databaseRead", "Read")]
        ].forEach(([value, label]) => {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = label;
          readSelect.appendChild(option);
        });
        readSelect.value = notificationReadFilter;
        readSelect.addEventListener("change", () => {
          notificationReadFilter = readSelect.value;
          renderTable(tableName, rows, table, referenceData);
        });
        filters.appendChild(createFilterField(
          translate("databaseReadState", "Read state"),
          readSelect
        ));

        const typeValues = Array.from(new Set(rows
          .map((row) => row.NotificationType)
          .filter((value) => value != null && value !== "")))
          .sort((left, right) => String(left).localeCompare(String(right)));
        if (typeValues.length) {
          const typeSelect = document.createElement("select");
          typeSelect.className = "form-field__control";
          typeSelect.setAttribute("aria-label", translate("databaseNotificationType", "Notification type"));
          const allOption = document.createElement("option");
          allOption.value = "";
          allOption.textContent = translate("databaseAllValues", "All values");
          typeSelect.appendChild(allOption);
          typeValues.forEach((value) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = value;
            typeSelect.appendChild(option);
          });
          typeSelect.value = notificationTypeFilter;
          typeSelect.addEventListener("change", () => {
            notificationTypeFilter = typeSelect.value;
            renderTable(tableName, rows, table, referenceData);
          });
          filters.appendChild(createFilterField(
            translate("databaseNotificationType", "Notification type"),
            typeSelect
          ));
        }
      }

      if (isEmployer) {
        Object.entries(referenceData.options).forEach(([fieldName, options]) => {
          if (!options.length) return;
          const select = document.createElement("select");
          select.className = "form-field__control";
          select.setAttribute("aria-label", labelFor(fieldName));
          const allOption = document.createElement("option");
          allOption.value = "";
          allOption.textContent = translate("databaseAllValues", "All values");
          select.appendChild(allOption);
          options.forEach((item) => {
            const option = document.createElement("option");
            option.value = String(item.value);
            option.textContent = item.label;
            select.appendChild(option);
          });
          select.value = referenceFilters[fieldName] || "";
          select.addEventListener("change", () => {
            referenceFilters[fieldName] = select.value;
            renderTable(tableName, rows, table, referenceData);
          });
          filters.appendChild(createFilterField(labelFor(fieldName), select));
        });
      }

      const dateFields = isEmployer ? table.columns.filter((field) => (
        field.type === "date" || field.type === "datetime2"
      )) : [];
      if (dateFields.length) {
        if (!dateFields.some((field) => field.name === dateFilter.field)) {
          dateFilter.field = defaultDateField(dateFields);
        }

        const fieldSelect = document.createElement("select");
        fieldSelect.className = "form-field__control";
        fieldSelect.setAttribute("aria-label", translate("databaseDateField", "Date field"));
        dateFields.forEach((field) => {
          const option = document.createElement("option");
          option.value = field.name;
          option.textContent = labelFor(field.name);
          fieldSelect.appendChild(option);
        });
        fieldSelect.value = dateFilter.field;
        fieldSelect.addEventListener("change", () => {
          dateFilter.field = fieldSelect.value;
          renderTable(tableName, rows, table, referenceData);
        });
        filters.appendChild(createFilterField(
          translate("databaseDateField", "Date field"),
          fieldSelect
        ));

        const from = document.createElement("input");
        from.type = "date";
        from.className = "form-field__control";
        from.value = dateFilter.from;
        from.setAttribute("aria-label", translate("databaseFromDate", "From date"));
        from.addEventListener("change", () => {
          dateFilter.from = from.value;
          renderTable(tableName, rows, table, referenceData);
        });
        filters.appendChild(createFilterField(
          translate("databaseFromDate", "From date"),
          from
        ));

        const to = document.createElement("input");
        to.type = "date";
        to.className = "form-field__control";
        to.value = dateFilter.to;
        to.setAttribute("aria-label", translate("databaseToDate", "To date"));
        to.addEventListener("change", () => {
          dateFilter.to = to.value;
          renderTable(tableName, rows, table, referenceData);
        });
        filters.appendChild(createFilterField(
          translate("databaseToDate", "To date"),
          to
        ));
      }

      if (isEmployer) {
        const clear = document.createElement("button");
        clear.type = "button";
        clear.className = "ui-button ui-button--secondary";
        clear.textContent = translate("databaseClearFilters", "Clear filters");
        clear.addEventListener("click", () => {
          searchQuery = "";
          statusFilter = "";
          notificationReadFilter = "";
          notificationTypeFilter = "";
          referenceFilters = {};
          dateFilter = {
            field: dateFields.length ? defaultDateField(dateFields) : "",
            from: "",
            to: ""
          };
          renderFilters(tableName, rows, table, referenceData)
            .then(() => renderTable(tableName, rows, table, referenceData))
            .catch((error) => setStatus(errorMessage(error), true));
        });
        filters.appendChild(clear);
      }
    }

    function renderTable(tableName, rows, table, referenceData) {
      const filtered = rows.filter((row) => (
        rowMatches(tableName, row, table, referenceData)
      ));
      count.textContent = translate("databaseRecordCount", "Records:") + " " + filtered.length;
      const viewAction = (row) => ({
        label: translate("databaseViewRecord", "View"),
        onClick: () => openRecordDetails(tableName, row, referenceData)
          .catch((error) => setStatus(errorMessage(error), true))
      });
      const deleteAction = (row) => ({
        label: translate("databaseDeleteRecord", "Delete"),
        onClick: async () => {
          if (!window.confirm(translate("databaseConfirmDelete", "Delete this demo record? Related records may prevent deletion."))) return;
          try {
            await window.HRDatabaseDemoService.deleteRecord(
              tableName,
              row[table.key],
              contextFor(tableName)
            );
            setStatus(translate("databaseDeleted", "The demo record was deleted."), false);
            await render();
          } catch (error) {
            setStatus(errorMessage(error), true);
          }
        }
      });
      const actions = route.registrationRequests
        ? (row) => String(row.CompanyStatus || "").toLowerCase() === "pending"
          ? [
            {
              label: translate("superAdminRequestApprove", "Approve"),
              ariaLabel: translate("superAdminRequestApprove", "Approve") + ": " + row.CompanyName,
              onClick: () => updateRegistrationStatus(row, "approved")
            },
            {
              label: translate("superAdminRequestReject", "Reject"),
              ariaLabel: translate("superAdminRequestReject", "Reject") + ": " + row.CompanyName,
              onClick: () => updateRegistrationStatus(row, "rejected")
            }
          ]
          : []
        : isEmployer && route.id === "employer-notifications"
          ? (row) => {
            const rowActions = [viewAction(row)];
            if (!row.IsRead) {
              rowActions.push({
                label: translate("databaseMarkNotificationRead", "Mark read"),
                onClick: async () => {
                  try {
                    await window.HRDatabaseDemoService.markNotificationRead(
                      row[table.key],
                      contextFor(tableName)
                    );
                    setStatus(translate("databaseNotificationMarkedRead", "The mock notification was marked read."), false);
                    await render();
                  } catch (error) {
                    setStatus(errorMessage(error), true);
                  }
                }
              });
            }
            return rowActions;
          }
        : platformRoute
          ? (row) => {
            const rowActions = [viewAction(row)];
            if (!route.readOnly && !table.readOnly && !route.companyUsage) {
              rowActions.push({
                label: translate("databaseEditRecord", "Edit"),
                onClick: () => openEditor(tableName, row)
              });
            }
            return rowActions;
          }
          : isEmployer
            ? (row) => {
              const rowActions = [viewAction(row)];
              if (canCreateOrEdit(tableName, table, referenceData)) {
                rowActions.push({
                  label: translate("databaseEditRecord", "Edit"),
                  onClick: () => openEditor(tableName, row)
                });
              }
              if (canDelete(tableName, table)) rowActions.push(deleteAction(row));
              return rowActions;
            }
            : route.readOnly || table.readOnly || isBlockedSensitiveTable(tableName, table)
              ? null
              : (row) => [
                {
                  label: translate("databaseEditRecord", "Edit"),
                  onClick: () => openEditor(tableName, row)
                },
                deleteAction(row)
              ];
      tableHost.replaceChildren(window.HRDataTable.create({
        label: entityLabel(tableName),
        columns: visibleColumns(tableName, table).map((field) => ({
          key: field.name,
          label: labelFor(field.name),
          sortable: true,
          render: (row) => formatFieldValue(row, field, referenceData)
        })),
        rows: filtered,
        pageSize: 8,
        actions,
        emptyTitle: translate("databaseNoRecords", "No records found"),
        emptyMessage: isEntityReadOnly(tableName, table)
          || !canCreateOrEdit(tableName, table, referenceData)
          ? translate("databaseReadOnlyNoRecordsDetail", "No records are available in this read-only view for the selected filters.")
          : translate("databaseNoRecordsDetail", "Add a demo record or change the search filters.")
      }));
    }

    function renderCompanyUsageSummary(employees, branches) {
      const container = root.querySelector("[data-company-usage-summary]");
      const definitions = [
        { label: "platformUsageEmployeeCount", value: employees },
        { label: "platformUsageBranchCount", value: branches }
      ];
      const cards = definitions.map((definition) => {
        const card = document.createElement("article");
        const label = document.createElement("h2");
        const value = document.createElement("p");
        card.className = "company-usage-summary__card";
        label.textContent = translate(definition.label, definition.label);
        value.textContent = new Intl.NumberFormat(language).format(definition.value);
        card.append(label, value);
        return card;
      });
      container.replaceChildren(...cards);
    }

    async function updateCompanyUsageSummary() {
      if (!route.companyUsage) return;
      const context = { companyId: currentCompanyId() };
      const [employees, branches] = await Promise.all([
        window.HRDatabaseDemoService.getRows("Employees", context),
        window.HRDatabaseDemoService.getRows("Branches", context)
      ]);
      renderCompanyUsageSummary(employees.length, branches.length);
    }

    async function render() {
      const tableName = currentTableName();
      const table = schema.tables[tableName];
      if (!table) throw new Error("The selected database entity is not configured.");
      if (isEmployer) {
        setStatus(translate("databaseLoading", "Loading demo records..."), false);
      }
      const context = contextFor(tableName);
      const rows = await window.HRDatabaseDemoService.getRows(tableName, context);
      const referenceData = await getReferenceData(tableName, table);
      addButton.hidden = Boolean(
        !canCreateOrEdit(tableName, table, referenceData)
        || route.registrationRequests
        || (isEmployer && tableName === "Companies")
      );
      if (isBlockedSensitiveTable(tableName, table)) {
        setStatus(translate("databaseSensitiveNotice", "Authentication records are not loaded or saved in browser storage."), false);
      } else if (safePlatformUserTable(tableName)) {
        setStatus(translate("platformUsersSafeFieldsNotice", "Password hashes and authentication secrets are excluded from this browser demo."), false);
      } else if (hasUnavailableSensitiveReference(tableName, table)) {
        setStatus(translate("databaseSensitiveReferenceNotice", "This table references protected user records and cannot be changed in the browser demo."), false);
      } else if (isEmployer && route.id === "employer-notifications") {
        setStatus(translate("databaseNotificationMockNotice", "Mock notifications only. Marking read updates browser-local demo data; no notification is sent."), false);
      } else if (isEmployer && route.id === "employer-recruitment") {
        setStatus(translate("databaseRecruitmentMockNotice", "Recruitment workflows are not implemented. These records are view-only mock demonstrations."), false);
      } else if (isEmployer && route.id === "employer-audit") {
        setStatus(translate("databaseAuditMockNotice", "Frontend audit view only. No browser action creates real or backend audit entries."), false);
      } else if (isBackendProcedureEntity(tableName)) {
        setStatus(translate("databaseBackendProcedureNotice", "Viewing only: writes require the documented backend procedure; this browser demo does not perform it."), false);
      } else if (isDeferredEntity(tableName)) {
        setStatus(translate("databaseDeferredFeatureNotice", "Viewing only: this feature is deferred; no flexible, multiple-shift, or overnight behavior is simulated."), false);
      } else if (isEmployer && tableName === "Permissions") {
        setStatus(translate("databaseGlobalPermissionsNotice", "The permission catalog is global and read-only for company users."), false);
      } else if (hasUnavailableAssignmentReferences(tableName, referenceData)) {
        setStatus(translate("databaseAssignmentReferenceNotice", "Role-permission assignments are unavailable until the documented roles and permissions exist in the demo data."), false);
      } else if (isEmployer && tableName === "RolePermissions") {
        setStatus(translate("databaseMockAuthorizationNotice", "Role assignments update browser demo data only; they do not enforce authorization."), false);
      } else if (
        isEmployer
        && canCreateOrEdit(tableName, table, referenceData)
        && !canDelete(tableName, table)
      ) {
        setStatus(translate("databaseDeleteRestrictionNotice", "Company demo records cannot be deleted here; only documented role-assignment records are deletable."), false);
      } else {
        setStatus("", false);
      }
      await updateCompanyUsageSummary();
      await renderFilters(tableName, rows, table, referenceData);
      renderTable(tableName, rows, table, referenceData);
    }

    async function initialize() {
      schema = await window.HRDatabaseDemoService.getSchema();
      companies = await window.HRDatabaseDemoService.getCompanies();
      const entityNames = route.entities.filter((name) => schema.tables[name]);
      if (!entityNames.length || entityNames.length !== route.entities.length) {
        throw new Error("A configured database module references an unknown documented entity.");
      }

      entityField.hidden = entityNames.length < 2;
      entitySelect.replaceChildren();
      entityNames.forEach((name) => {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = entityLabel(name);
        entitySelect.appendChild(option);
      });

      const hasCompanyScopedEntity = entityNames.some((name) => schema.tables[name].tenantScoped);
      const usageSummary = root.querySelector("[data-company-usage-summary]");
      usageSummary.hidden = !route.companyUsage;
      if (platformRoute && hasCompanyScopedEntity) {
        companyField.hidden = false;
        companySelect.replaceChildren();
        companies.forEach((company) => {
          const option = document.createElement("option");
          option.value = String(company.CompanyID);
          option.textContent = company.CompanyName + " (#" + company.CompanyID + ")";
          companySelect.appendChild(option);
        });
      } else {
        companyField.hidden = true;
      }

      const fixedCompany = companies.find((company) => company.CompanyID === employerCompanyId);
      if (isEmployer && !fixedCompany) {
        throw new Error("The configured employer demo company does not exist in database demo data.");
      }

      entitySelect.addEventListener("change", () => {
        searchQuery = "";
        statusFilter = route.registrationRequests ? "pending" : "";
        notificationReadFilter = "";
        notificationTypeFilter = "";
        referenceFilters = {};
        dateFilter = { field: "", from: "", to: "" };
        render().catch((error) => setStatus(errorMessage(error), true));
      });
      if (!companyField.hidden) {
        companySelect.addEventListener("change", () => {
          searchQuery = "";
          statusFilter = "";
          notificationReadFilter = "";
          notificationTypeFilter = "";
          referenceFilters = {};
          dateFilter = { field: "", from: "", to: "" };
          render().catch((error) => setStatus(errorMessage(error), true));
        });
      }
      addButton.addEventListener("click", () => {
        openEditor(currentTableName(), null).catch((error) => setStatus(errorMessage(error), true));
      });
      await render();
      window.addEventListener("hr:languagechange", handleLanguageChange);
    }

    function handleLanguageChange(event) {
      if (!root.isConnected) {
        window.removeEventListener("hr:languagechange", handleLanguageChange);
        return;
      }
      language = event.detail.language;
      Array.from(entitySelect.options).forEach((option) => {
        option.textContent = entityLabel(option.value);
      });
      render().catch((error) => setStatus(errorMessage(error), true));
    }

    initialize().catch((error) => {
      setStatus(errorMessage(error), true);
      addButton.hidden = true;
      entitySelect.disabled = true;
      companySelect.disabled = true;
    });
  }
};
