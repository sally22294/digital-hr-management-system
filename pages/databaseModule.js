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
        "cross-company-reference": "databaseErrorCrossCompanyReference",
        "record-in-use": "databaseErrorRecordInUse",
        "company-access-denied": "databaseErrorCompanyAccessDenied",
        "company-context-required": "databaseErrorCompanyContextRequired"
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

    function rowMatches(tableName, row, table) {
      const query = searchQuery.trim().toLocaleLowerCase();
      const textMatches = !query || table.columns.some((field) => (
        String(row[field.name] == null ? "" : row[field.name]).toLocaleLowerCase().includes(query)
      ));
      if (!textMatches) return false;
      const statusField = table.columns.find((field) => /Status$/.test(field.name));
      return !statusFilter || !statusField
        || String(row[statusField.name] || "").toLowerCase() === statusFilter.toLowerCase();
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

    async function createControl(tableName, field, value, disabled) {
      const id = "database-field-" + field.name;
      const common = {
        id,
        name: field.name,
        label: labelFor(field.name),
        value: value == null ? "" : value,
        disabled
      };

      if (field.type === "computed" || field.primaryKey || field.name === "CompanyID") return null;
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

      for (const field of table.columns) {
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

    async function renderFilters(tableName, rows, table) {
      filters.replaceChildren();
      const search = document.createElement("input");
      search.type = "search";
      search.className = "form-field__control";
      search.placeholder = translate("databaseSearchPlaceholder", "Search these records");
      search.setAttribute("aria-label", translate("databaseSearchLabel", "Search records"));
      search.value = searchQuery;
      search.addEventListener("input", () => {
        searchQuery = search.value;
        renderTable(tableName, rows, table);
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
          renderTable(tableName, rows, table);
        });
        filters.appendChild(select);
      }
    }

    function renderTable(tableName, rows, table) {
      const filtered = rows.filter((row) => rowMatches(tableName, row, table));
      count.textContent = translate("databaseRecordCount", "Records:") + " " + filtered.length;
      tableHost.replaceChildren(window.HRDataTable.create({
        label: entityLabel(tableName),
        columns: table.columns.map((field) => ({
          key: field.name,
          label: labelFor(field.name),
          sortable: true,
          render: (row) => formatValue(row[field.name], field)
        })),
        rows: filtered,
        pageSize: 8,
        actions: route.readOnly || table.readOnly || table.sensitive
          ? null
          : route.registrationRequests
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
            : (row) => [
            {
              label: translate("databaseEditRecord", "Edit"),
              onClick: () => openEditor(tableName, row)
            },
            {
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
            }
          ],
        emptyTitle: translate("databaseNoRecords", "No records found"),
        emptyMessage: translate("databaseNoRecordsDetail", "Add a demo record or change the search filters.")
      }));
    }

    async function render() {
      const tableName = currentTableName();
      const table = schema.tables[tableName];
      if (!table) throw new Error("The selected database entity is not configured.");
      const context = contextFor(tableName);
      const rows = await window.HRDatabaseDemoService.getRows(tableName, context);
      addButton.hidden = Boolean(
        route.readOnly
        || table.readOnly
        || table.sensitive
        || route.registrationRequests
        || (isEmployer && tableName === "Companies")
      );
      if (table.sensitive) {
        setStatus(translate("databaseSensitiveNotice", "Authentication records are not loaded or saved in browser storage."), false);
      } else {
        setStatus("", false);
      }
      await renderFilters(tableName, rows, table);
      renderTable(tableName, rows, table);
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
        render().catch((error) => setStatus(errorMessage(error), true));
      });
      if (!companyField.hidden) {
        companySelect.addEventListener("change", () => {
          searchQuery = "";
          statusFilter = "";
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
