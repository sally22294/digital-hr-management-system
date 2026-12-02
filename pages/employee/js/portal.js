window.HREmployeePortal = {
  mount(root, route) {
    if (!root || !route) throw new Error("The employee portal requires a root and route.");

    let language = window.HRLocalization.getLanguage();

    function translate(key, fallback) {
      const value = window.HRLocalization.translate(key);
      return value === key ? fallback : value;
    }

    function createEmpty(titleKey, detailKey) {
      return window.HRFeedback.createEmptyState({
        title: translate(titleKey, ""),
        description: translate(detailKey, "")
      });
    }

    function createCard(label, value) {
      const card = document.createElement("article");
      card.className = "employee-self-service__card";
      const labelNode = document.createElement("span");
      const valueNode = document.createElement("strong");
      labelNode.textContent = label;
      valueNode.textContent = value;
      card.append(labelNode, valueNode);
      return card;
    }

    function createTable(label, columns, rows) {
      return window.HRDataTable.create({
        label,
        columns,
        rows,
        pageSize: 8,
        emptyTitle: translate("employeeNoRecords", "No records found"),
        emptyMessage: translate("employeeNoRecordsDetail", "No records are available for this demo employee.")
      });
    }

    function valueText(value) {
      if (value == null || value === "") return translate("employeeUnavailable", "Unavailable");
      if (typeof value === "boolean") return value ? translate("databaseYes", "Yes") : translate("databaseNo", "No");
      return String(value);
    }

    async function renderDashboard() {
      const data = await window.HREmployeePortalService.getDashboard();
      const employee = data.employee;
      const cards = document.createElement("div");
      cards.className = "employee-self-service__summary";
      cards.append(
        createCard(translate("employeeEmployeeNumber", "Employee number"), valueText(employee.EmployeeNumber)),
        createCard(translate("employeePosition", "Position"), valueText(data.position && data.position.PositionName)),
        createCard(translate("employeeBranch", "Branch"), valueText(data.branch && data.branch.BranchName)),
        createCard(translate("employeeSchedule", "Schedule"), valueText(data.schedule && data.schedule.ScheduleName)),
        createCard(translate("employeeAttendance", "Attendance"), String(data.attendance.length)),
        createCard(translate("employeeLeave", "Leave"), String(data.leaveRequests.length)),
        createCard(translate("employeePayroll", "Payroll"), String(data.payroll.length)),
        createCard(translate("employeeProjects", "Projects"), String(data.projects.length)),
        createCard(translate("employeeTraining", "Training"), String(data.training.length)),
        createCard(translate("employeeNotifications", "Notifications"), String(data.notifications.length))
      );
      const notice = document.createElement("p");
      notice.className = "employee-self-service__notice";
      notice.textContent = translate(
        "employeeMockContextNotice",
        "Mock employee context: Employee 1 at company 1. This is isolated demonstration data, not backend authorization."
      );
      root.replaceChildren(notice, cards);
    }

    async function renderAttendance() {
      const data = await window.HREmployeePortalService.getAttendance();
      const sections = [];
      sections.push(createEmpty(
        "employeeAttendanceNoRecordsTitle",
        "employeeAttendanceNoRecordsDetail"
      ));
      if (data.attendance.length) {
        sections.push(createTable(
          translate("employeeAttendanceTable", "Attendance"),
          [
            { key: "AttendanceDate", label: translate("employeeAttendanceDate", "Date") },
            { key: "CheckInTime", label: translate("employeeCheckIn", "Check-in") },
            { key: "CheckOutTime", label: translate("employeeCheckOut", "Check-out") },
            { key: "Status", label: translate("employeeStatus", "Status") },
            { key: "RecordedSource", label: translate("employeeRecordedSource", "Recorded source") }
          ],
          data.attendance
        ));
      }
      const evaluations = document.createElement("section");
      evaluations.className = "employee-self-service__section";
      const heading = document.createElement("h2");
      heading.textContent = translate("employeeEvaluations", "Evaluations");
      evaluations.append(heading);
      if (data.evaluations.length) {
        evaluations.append(createTable(
          translate("employeeEvaluations", "Evaluations"),
          [
            { key: "EvaluationDate", label: translate("employeeDate", "Date") },
            { key: "ScheduledMinutes", label: translate("employeeScheduledMinutes", "Scheduled minutes") },
            { key: "ActualMinutes", label: translate("employeeActualMinutes", "Actual minutes") },
            { key: "LateMinutes", label: translate("employeeLateMinutes", "Late minutes") },
            { key: "OvertimeMinutes", label: translate("employeeOvertimeMinutes", "Overtime minutes") },
            { key: "ShortageMinutes", label: translate("employeeShortageMinutes", "Shortage minutes") },
            { key: "EvaluationStatus", label: translate("employeeStatus", "Status") }
          ],
          data.evaluations
        ));
      } else {
        evaluations.append(createEmpty("employeeNoEvaluations", "employeeNoEvaluationsDetail"));
      }
      const shortfalls = document.createElement("section");
      shortfalls.className = "employee-self-service__section";
      const shortfallHeading = document.createElement("h2");
      shortfallHeading.textContent = translate("employeeShortfalls", "Shortfalls");
      shortfalls.append(shortfallHeading);
      if (data.shortfalls.length) {
        shortfalls.append(createTable(
          translate("employeeShortfalls", "Shortfalls"),
          [
            { key: "ShortfallDate", label: translate("employeeDate", "Date") },
            { key: "ShortfallMinutes", label: translate("employeeShortageMinutes", "Shortage minutes") },
            { key: "Status", label: translate("employeeStatus", "Status") }
          ],
          data.shortfalls
        ));
      } else {
        shortfalls.append(createEmpty("employeeNoShortfalls", "employeeNoShortfallsDetail"));
      }
      const notice = document.createElement("p");
      notice.className = "employee-self-service__notice";
      notice.textContent = translate(
        "employeeAttendanceReadOnlyNotice",
        "Attendance capture, GPS verification, and calculated penalties are not implemented."
      );
      root.replaceChildren(notice);
      if (data.attendance.length) root.append(...sections.slice(1));
      else root.append(sections[0]);
      root.append(evaluations, shortfalls);
    }

    async function renderLeave() {
      const data = await window.HREmployeePortalService.getLeave();
      const wrapper = document.createElement("div");
      wrapper.className = "employee-self-service";
      const notice = document.createElement("p");
      notice.className = "employee-self-service__notice";
      notice.textContent = translate(
        "employeeLeaveMockNotice",
        "Leave submission is a local mock demonstration only. No approval, rejection, cancellation, or balance deduction is performed."
      );
      wrapper.append(notice);

      const balancesSection = document.createElement("section");
      balancesSection.className = "employee-self-service__section";
      const balancesHeading = document.createElement("h2");
      balancesHeading.textContent = translate("employeeLeaveBalances", "Leave balances");
      balancesSection.append(balancesHeading);
      balancesSection.append(data.balances.length
        ? createTable(
          translate("employeeLeaveBalances", "Leave balances"),
          [
            { key: "BalanceYear", label: translate("employeeBalanceYear", "Balance year") },
            { key: "OpeningBalance", label: translate("employeeOpeningBalance", "Opening balance") },
            { key: "AccruedDays", label: translate("employeeAccruedDays", "Accrued") },
            { key: "AdjustedDays", label: translate("employeeAdjustedDays", "Adjusted") },
            { key: "UsedDays", label: translate("employeeUsedDays", "Used") }
          ],
          data.balances
        )
        : createEmpty("employeeNoBalances", "employeeNoBalancesDetail"));

      const requestsSection = document.createElement("section");
      requestsSection.className = "employee-self-service__section";
      const requestsHeading = document.createElement("h2");
      requestsHeading.textContent = translate("employeeLeaveRequests", "Leave requests");
      requestsSection.append(requestsHeading);
      requestsSection.append(data.requests.length
        ? createTable(
          translate("employeeLeaveRequests", "Leave requests"),
          [
            { key: "StartDate", label: translate("employeeStartDate", "Start date") },
            { key: "EndDate", label: translate("employeeEndDate", "End date") },
            { key: "Reason", label: translate("employeeReason", "Reason") },
            { key: "RequestDate", label: translate("employeeRequestDate", "Requested") },
            { key: "RequestStatus", label: translate("employeeStatus", "Status") }
          ],
          data.requests
        )
        : createEmpty("employeeNoRequests", "employeeNoRequestsDetail"));

      if (data.types.length) {
        const form = document.createElement("form");
        form.className = "employee-self-service__form";
        const heading = document.createElement("h2");
        heading.textContent = translate("employeeNewLeaveRequest", "New local leave request");
        form.append(heading);
        form.innerHTML = [
          '<label><span>' + translate("employeeLeaveType", "Leave type") + '</span><select name="LeaveTypeID" class="form-field__control" required></select></label>',
          '<label><span>' + translate("employeeStartDate", "Start date") + '</span><input name="StartDate" type="date" class="form-field__control" required></label>',
          '<label><span>' + translate("employeeEndDate", "End date") + '</span><input name="EndDate" type="date" class="form-field__control" required></label>',
          '<label><span>' + translate("employeeReason", "Reason") + '</span><textarea name="Reason" class="form-field__control"></textarea></label>',
          '<button type="submit" class="ui-button ui-button--primary">' + translate("employeeSubmitLocalRequest", "Submit local request") + '</button>'
        ].join("");
        const select = form.querySelector("select");
        data.types.forEach((type) => {
          const option = document.createElement("option");
          option.value = String(type.LeaveTypeID);
          option.textContent = type.LeaveTypeName;
          select.appendChild(option);
        });
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const values = Object.fromEntries(new FormData(form));
          try {
            await window.HREmployeePortalService.createLeaveRequest(values);
            if (window.HRFeedback) {
              window.HRFeedback.showToast(translate("employeeLeaveSaved", "The local mock leave request was saved."), { type: "success" });
            }
            await renderLeave();
          } catch (error) {
            window.HRFeedback.showToast(error.message, { type: "error" });
          }
        });
        wrapper.append(form);
      }

      wrapper.append(balancesSection, requestsSection);
      root.replaceChildren(wrapper);
    }

    async function renderPayroll() {
      const data = await window.HREmployeePortalService.getPayroll();
      const notice = document.createElement("p");
      notice.className = "employee-self-service__notice";
      notice.textContent = translate(
        "employeePayrollReadOnlyNotice",
        "Payroll values are read-only mock records. No salary or deduction calculations are performed."
      );
      if (!data.payroll.length) {
        root.replaceChildren(
          notice,
          createEmpty("employeeNoPayroll", "employeeNoPayrollDetail")
        );
        return;
      }
      root.replaceChildren(
        notice,
        createTable(
          translate("employeePayroll", "Payroll"),
          [
            { key: "PayrollPeriodID", label: translate("employeePayrollPeriod", "Payroll period") },
            { key: "BasicSalary", label: translate("employeeBasicSalary", "Basic salary") },
            { key: "TotalAllowances", label: translate("employeeAllowances", "Allowances") },
            { key: "TotalDeductions", label: translate("employeeDeductions", "Deductions") },
            { key: "NetSalary", label: translate("employeeNetSalary", "Net salary") },
            { key: "SalaryCurrency", label: translate("employeeCurrency", "Currency") },
            { key: "PaymentStatus", label: translate("employeeStatus", "Status") },
            { key: "PaymentDate", label: translate("employeePaymentDate", "Payment date") }
          ],
          data.payroll
        )
      );
    }

    async function renderProfile() {
      const data = await window.HREmployeePortalService.getProfile();
      const employee = data.employee;
      const profile = document.createElement("div");
      profile.className = "employee-self-service__profile";
      profile.innerHTML =
        '<dl class="employee-self-service__details">'
        + '<dt>' + translate("employeeEmployeeNumber", "Employee number") + '</dt><dd>' + valueText(employee.EmployeeNumber) + '</dd>'
        + '<dt>' + translate("employeeName", "Name") + '</dt><dd>' + valueText(employee.FirstName + " " + employee.LastName) + '</dd>'
        + '<dt>' + translate("employeePosition", "Position") + '</dt><dd>' + valueText(data.position && data.position.PositionName) + '</dd>'
        + '<dt>' + translate("employeeDepartment", "Department") + '</dt><dd>' + valueText(data.department && data.department.DepartmentName) + '</dd>'
        + '<dt>' + translate("employeeHireDate", "Hire date") + '</dt><dd>' + valueText(employee.HireDate) + '</dd>'
        + '<dt>' + translate("employeeEmploymentStatus", "Employment status") + '</dt><dd>' + valueText(employee.EmploymentStatus) + '</dd>'
        + '</dl>';
      const branches = document.createElement("section");
      branches.className = "employee-self-service__section";
      branches.innerHTML = "<h2>" + translate("employeeBranchAssignments", "Branch assignments") + "</h2>";
      if (data.assignments.length) {
        branches.append(createTable(
          translate("employeeBranchAssignments", "Branch assignments"),
          [
            { key: "branch", label: translate("employeeBranch", "Branch"), render: (row) => valueText(row.branch && row.branch.BranchName) },
            { key: "AssignmentStatus", label: translate("employeeStatus", "Status"), render: (row) => valueText(row.assignment.AssignmentStatus) },
            { key: "EffectiveFrom", label: translate("employeeEffectiveFrom", "Effective from"), render: (row) => valueText(row.assignment.EffectiveFrom) },
            { key: "EffectiveTo", label: translate("employeeEffectiveTo", "Effective to"), render: (row) => valueText(row.assignment.EffectiveTo) }
          ],
          data.assignments
        ));
      } else {
        branches.append(createEmpty("employeeNoBranches", "employeeNoBranchesDetail"));
      }
      const contracts = document.createElement("section");
      contracts.className = "employee-self-service__section";
      contracts.innerHTML = "<h2>" + translate("employeeContracts", "Contracts") + "</h2>";
      contracts.append(data.contracts.length
        ? createTable(
          translate("employeeContracts", "Contracts"),
          [
            { key: "ContractNumber", label: translate("employeeContractNumber", "Contract number") },
            { key: "ContractType", label: translate("employeeContractType", "Contract type") },
            { key: "ContractStatus", label: translate("employeeStatus", "Status") },
            { key: "StartDate", label: translate("employeeStartDate", "Start date") },
            { key: "EndDate", label: translate("employeeEndDate", "End date") },
            { key: "BasicSalary", label: translate("employeeBasicSalary", "Basic salary") },
            { key: "SalaryCurrency", label: translate("employeeCurrency", "Currency") }
          ],
          data.contracts
        )
        : createEmpty("employeeNoContracts", "employeeNoContractsDetail"));
      const notice = document.createElement("p");
      notice.className = "employee-self-service__notice";
      notice.textContent = translate(
        "employeeProfileReadOnlyNotice",
        "Profile and contract editing are disabled in this frontend demo."
      );
      root.replaceChildren(notice, profile, branches, contracts);
    }

    async function renderProjectsTraining() {
      const data = await window.HREmployeePortalService.getProjectsAndTraining();
      const projects = document.createElement("section");
      projects.className = "employee-self-service__section";
      projects.innerHTML = "<h2>" + translate("employeeProjects", "Projects") + "</h2>";
      projects.append(data.projects.length
        ? createTable(
          translate("employeeProjects", "Projects"),
          [
            { key: "project", label: translate("employeeProject", "Project"), render: (row) => valueText(row.project && row.project.ProjectName) },
            { key: "RoleInProject", label: translate("employeeProjectRole", "Role"), render: (row) => valueText(row.assignment.RoleInProject) },
            { key: "AssignmentStatus", label: translate("employeeStatus", "Status"), render: (row) => valueText(row.assignment.AssignmentStatus) },
            { key: "StartDate", label: translate("employeeStartDate", "Start date"), render: (row) => valueText(row.assignment.StartDate) },
            { key: "EndDate", label: translate("employeeEndDate", "End date"), render: (row) => valueText(row.assignment.EndDate) }
          ],
          data.projects
        )
        : createEmpty("employeeNoProjects", "employeeNoProjectsDetail"));
      const training = document.createElement("section");
      training.className = "employee-self-service__section";
      training.innerHTML = "<h2>" + translate("employeeTraining", "Training") + "</h2>";
      training.append(data.training.length
        ? createTable(
          translate("employeeTraining", "Training"),
          [
            { key: "course", label: translate("employeeCourse", "Course"), render: (row) => valueText(row.course && row.course.CourseName) },
            { key: "EnrollmentDate", label: translate("employeeEnrollmentDate", "Enrolled"), render: (row) => valueText(row.record.EnrollmentDate) },
            { key: "CompletionDate", label: translate("employeeCompletionDate", "Completion"), render: (row) => valueText(row.record.CompletionDate) },
            { key: "TrainingStatus", label: translate("employeeStatus", "Status"), render: (row) => valueText(row.record.TrainingStatus) },
            { key: "CertificateIssued", label: translate("employeeCertificate", "Certificate"), render: (row) => valueText(row.record.CertificateIssued) }
          ],
          data.training
        )
        : createEmpty("employeeNoTraining", "employeeNoTrainingDetail"));
      root.replaceChildren(projects, training);
    }

    async function renderNotifications() {
      const notifications = await window.HREmployeePortalService.getNotifications();
      const notice = document.createElement("p");
      notice.className = "employee-self-service__notice";
      notice.textContent = translate(
        "employeeNotificationsMockNotice",
        "Mock notifications only. Mark Read updates browser-local demo data; no real notification is sent."
      );
      if (!notifications.length) {
        root.replaceChildren(
          notice,
          createEmpty("employeeNoNotifications", "employeeNoNotificationsDetail")
        );
        return;
      }
      const actions = (row) => row.IsRead ? [] : [{
        label: translate("employeeMarkRead", "Mark read"),
        onClick: async () => {
          await window.HREmployeePortalService.markNotificationRead(row.NotificationID);
          await renderNotifications();
        }
      }];
      root.replaceChildren(
        notice,
        window.HRDataTable.create({
          label: translate("employeeNotifications", "Notifications"),
          columns: [
            { key: "NotificationTitle", label: translate("employeeNotificationTitle", "Title") },
            { key: "NotificationMessage", label: translate("employeeNotificationMessage", "Message") },
            { key: "NotificationType", label: translate("employeeNotificationType", "Type") },
            { key: "CreatedAt", label: translate("employeeCreatedAt", "Created") },
            { key: "IsRead", label: translate("employeeReadState", "Read"), render: (row) => valueText(row.IsRead) }
          ],
          rows: notifications,
          pageSize: 8,
          actions
        })
      );
    }

    async function render() {
      root.setAttribute("aria-busy", "true");
      try {
        if (route.id === "employee-attendance") await renderAttendance();
        else if (route.id === "employee-leave") await renderLeave();
        else if (route.id === "employee-payroll") await renderPayroll();
        else if (route.id === "employee-profile") await renderProfile();
        else if (route.id === "employee-projects-training") await renderProjectsTraining();
        else if (route.id === "employee-notifications") await renderNotifications();
        else await renderDashboard();
      } catch (error) {
        root.replaceChildren(window.HRFeedback.createAlert({
          type: "error",
          title: translate("employeeLoadError", "Could not load employee records"),
          message: error.message
        }));
      } finally {
        root.removeAttribute("aria-busy");
      }
    }

    window.addEventListener("hr:languagechange", (event) => {
      language = event.detail.language;
      render();
    });
    render();
  }
};
