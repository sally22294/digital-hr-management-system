window.HREmployeePortalService = (function () {
  const companyId = Number(window.HRConfig.defaultDemoCompanyId || 1);
  const employeeId = 1;

  function ensureEmployeeRow(row) {
    if (!row || row.CompanyID !== companyId) {
      throw new Error("The demo employee context is outside the selected company.");
    }
  }

  async function getEmployee() {
    const employees = await window.HRDatabaseDemoService.getRows("Employees", { companyId });
    const employee = employees.find((row) => row.EmployeeID === employeeId);
    ensureEmployeeRow(employee);
    return employee;
  }

  async function getOwnRows(tableName, employeeField) {
    const rows = await window.HRDatabaseDemoService.getRows(tableName, { companyId });
    return rows.filter((row) => (
      row.CompanyID === companyId
      && row[employeeField] === employeeId
    ));
  }

  async function getNotifications() {
    const users = await window.HRDatabaseDemoService.getRows("Users", { companyId });
    const employeeUserIds = users
      .filter((user) => user.EmployeeID === employeeId && user.CompanyID === companyId)
      .map((user) => user.UserID);
    if (!employeeUserIds.length) return [];
    const notifications = await window.HRDatabaseDemoService.getRows("Notifications", { companyId });
    return notifications.filter((row) => (
      row.CompanyID === companyId
      && employeeUserIds.includes(row.UserID)
    ));
  }

  return {
    context() {
      return { companyId, employeeId };
    },

    async getDashboard() {
      const [
        employee,
        branches,
        branchAssignments,
        scheduleAssignments,
        schedules,
        positions,
        attendance,
        leaveRequests,
        payroll,
        projects,
        training,
        notifications
      ] = await Promise.all([
        getEmployee(),
        window.HRDatabaseDemoService.getRows("Branches", { companyId }),
        window.HRDatabaseDemoService.getRows("EmployeeBranchAssignments", { companyId }),
        window.HRDatabaseDemoService.getRows("EmployeeScheduleAssignments", { companyId }),
        window.HRDatabaseDemoService.getRows("WorkSchedules", { companyId }),
        window.HRDatabaseDemoService.getRows("JobPositions", { companyId }),
        getOwnRows("Attendance", "EmployeeID"),
        getOwnRows("LeaveRequests", "EmployeeID"),
        getOwnRows("Payroll", "EmployeeID"),
        getOwnRows("EmployeeProjects", "EmployeeID"),
        getOwnRows("EmployeeTraining", "EmployeeID"),
        getNotifications()
      ]);
      const assignment = branchAssignments.find((row) => (
        row.CompanyID === companyId && row.EmployeeID === employeeId
      ));
      const branch = assignment
        ? branches.find((row) => row.CompanyID === companyId && row.BranchID === assignment.BranchID)
        : null;
      const scheduleAssignment = scheduleAssignments.find((row) => (
        row.CompanyID === companyId && row.EmployeeID === employeeId
      ));
      const schedule = scheduleAssignment
        ? schedules.find((row) => row.CompanyID === companyId && row.WorkScheduleID === scheduleAssignment.WorkScheduleID)
        : null;
      const position = positions.find((row) => (
        row.CompanyID === companyId && row.JobPositionID === employee.JobPositionID
      ));
      return {
        employee,
        position,
        branch,
        schedule,
        attendance,
        leaveRequests,
        payroll,
        projects,
        training,
        notifications
      };
    },

    getEmployee,

    async getAttendance() {
      const attendance = await getOwnRows("Attendance", "EmployeeID");
      const evaluations = await window.HRDatabaseDemoService.getRows("AttendanceEvaluations", { companyId });
      const shortfalls = await window.HRDatabaseDemoService.getRows("WorkTimeShortfalls", { companyId });
      return {
        attendance,
        evaluations: evaluations.filter((row) => row.CompanyID === companyId && row.EmployeeID === employeeId),
        shortfalls: shortfalls.filter((row) => row.CompanyID === companyId && row.EmployeeID === employeeId)
      };
    },

    async getLeave() {
      const [requests, balances, transactions, types] = await Promise.all([
        getOwnRows("LeaveRequests", "EmployeeID"),
        getOwnRows("LeaveBalances", "EmployeeID"),
        window.HRDatabaseDemoService.getRows("LeaveBalanceTransactions", { companyId }),
        window.HRDatabaseDemoService.getRows("LeaveTypes", { companyId })
      ]);
      const balanceIds = new Set(balances.map((row) => row.LeaveBalanceID));
      const requestIds = new Set(requests.map((row) => row.LeaveRequestID));
      return {
        requests,
        balances,
        transactions: transactions.filter((row) => (
          row.CompanyID === companyId
          && (balanceIds.has(row.LeaveBalanceID) || requestIds.has(row.LeaveRequestID))
        )),
        types: types.filter((row) => row.CompanyID === companyId)
      };
    },

    async createLeaveRequest(values) {
      const types = await window.HRDatabaseDemoService.getRows("LeaveTypes", { companyId });
      const type = types.find((row) => (
        row.CompanyID === companyId
        && row.LeaveTypeID === Number(values.LeaveTypeID)
      ));
      if (!type) throw new Error("Select an available documented leave type.");
      return window.HRDatabaseDemoService.createRecord("LeaveRequests", {
        EmployeeID: employeeId,
        LeaveTypeID: type.LeaveTypeID,
        StartDate: values.StartDate,
        EndDate: values.EndDate,
        Reason: values.Reason,
        RequestDate: new Date().toISOString()
      }, { companyId });
    },

    async getPayroll() {
      const [payroll, details] = await Promise.all([
        getOwnRows("Payroll", "EmployeeID"),
        window.HRDatabaseDemoService.getRows("PayrollDetails", { companyId })
      ]);
      const payrollIds = new Set(payroll.map((row) => row.PayrollID));
      return {
        payroll,
        details: details.filter((row) => (
          row.CompanyID === companyId && payrollIds.has(row.PayrollID)
        ))
      };
    },

    async getProfile() {
      const [
        employee,
        position,
        departments,
        contracts,
        branches,
        branchAssignments
      ] = await Promise.all([
        getEmployee(),
        window.HRDatabaseDemoService.getRows("JobPositions", { companyId }),
        window.HRDatabaseDemoService.getRows("Departments", { companyId }),
        window.HRDatabaseDemoService.getRows("EmploymentContracts", { companyId }),
        window.HRDatabaseDemoService.getRows("Branches", { companyId }),
        window.HRDatabaseDemoService.getRows("EmployeeBranchAssignments", { companyId })
      ]);
      const positionRow = position.find((row) => (
        row.CompanyID === companyId && row.JobPositionID === employee.JobPositionID
      ));
      const department = positionRow
        ? departments.find((row) => (
          row.CompanyID === companyId && row.DepartmentID === positionRow.DepartmentID
        ))
        : null;
      return {
        employee,
        position: positionRow,
        department,
        contracts: contracts.filter((row) => (
          row.CompanyID === companyId && row.EmployeeID === employeeId
        )),
        assignments: branchAssignments
          .filter((row) => row.CompanyID === companyId && row.EmployeeID === employeeId)
          .map((assignment) => ({
            assignment,
            branch: branches.find((branch) => (
              branch.CompanyID === companyId && branch.BranchID === assignment.BranchID
            )) || null
          }))
      };
    },

    async getProjectsAndTraining() {
      const [projects, employeeProjects, courses, employeeTraining] = await Promise.all([
        window.HRDatabaseDemoService.getRows("Projects", { companyId }),
        getOwnRows("EmployeeProjects", "EmployeeID"),
        window.HRDatabaseDemoService.getRows("TrainingCourses", { companyId }),
        getOwnRows("EmployeeTraining", "EmployeeID")
      ]);
      return {
        projects: employeeProjects.map((assignment) => ({
          assignment,
          project: projects.find((project) => (
            project.CompanyID === companyId
            && project.ProjectID === assignment.ProjectID
          )) || null
        })),
        training: employeeTraining.map((record) => ({
          record,
          course: courses.find((course) => (
            course.CompanyID === companyId
            && course.TrainingCourseID === record.TrainingCourseID
          )) || null
        }))
      };
    },

    getNotifications,

    async markNotificationRead(notificationId) {
      const notifications = await getNotifications();
      const notification = notifications.find((row) => row.NotificationID === Number(notificationId));
      if (!notification) throw new Error("This notification is not available to the demo employee.");
      return window.HRDatabaseDemoService.markNotificationRead(notificationId, { companyId });
    }
  };
})();
