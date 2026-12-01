window.HREmployerDashboardService = (function () {
  const departmentLabelKeys = {
    OPS: "employerDepartmentOperations",
    TECH: "employerDepartmentTechnology",
    PEOPLE: "employerDepartmentPeople",
    FIN: "employerDepartmentFinance",
    SUPPORT: "employerDepartmentSupport"
  };

  function getCompanyContext() {
    const companyId = window.HRConfig && window.HRConfig.defaultDemoCompanyId;
    if (!Number.isSafeInteger(Number(companyId)) || Number(companyId) <= 0) {
      throw new Error("A valid demo company must be configured for the Employer dashboard.");
    }
    return { companyId: Number(companyId), employerScope: true };
  }

  function countByStatus(rows, statusField, status) {
    return rows.filter((row) => String(row[statusField] || "").trim().toLowerCase() === status).length;
  }

  async function getDashboardOverview() {
    const context = getCompanyContext();
    const [companies, employees, departments, positions, vacancies, applications, leaveRequests, auditLogs] = await Promise.all([
      window.HRDatabaseDemoService.getRows("Companies", context),
      window.HRDatabaseDemoService.getRows("Employees", context),
      window.HRDatabaseDemoService.getRows("Departments", context),
      window.HRDatabaseDemoService.getRows("JobPositions", context),
      window.HRDatabaseDemoService.getRows("JobVacancies", context),
      window.HRDatabaseDemoService.getRows("JobApplications", context),
      window.HRDatabaseDemoService.getRows("LeaveRequests", context),
      window.HRDatabaseDemoService.getRows("AuditLogs", context)
    ]);

    const positionDepartmentIds = new Map(
      positions.map((position) => [position.JobPositionID, position.DepartmentID])
    );
    const departmentCounts = new Map();
    let unassignedEmployeeCount = 0;
    employees.forEach((employee) => {
      const departmentId = positionDepartmentIds.get(employee.JobPositionID);
      if (departmentId != null) {
        departmentCounts.set(departmentId, (departmentCounts.get(departmentId) || 0) + 1);
      } else {
        unassignedEmployeeCount += 1;
      }
    });

    const statusCounts = { active: 0, onLeave: 0, inactive: 0, other: 0 };
    employees.forEach((employee) => {
      const status = String(employee.EmploymentStatus || "").trim().toLowerCase().replace(/[\s_-]/g, "");
      if (status === "active") statusCounts.active += 1;
      else if (status === "onleave") statusCounts.onLeave += 1;
      else if (status === "inactive") statusCounts.inactive += 1;
      else statusCounts.other += 1;
    });

    const company = companies[0];
    if (!company) throw new Error("The configured demo company was not found.");
    const departmentWorkforce = departments.map((department) => ({
      labelKey: departmentLabelKeys[department.DepartmentCode] || department.DepartmentName,
      count: departmentCounts.get(department.DepartmentID) || 0
    }));
    if (unassignedEmployeeCount) {
      departmentWorkforce.push({
        labelKey: "employerDepartmentUnassigned",
        count: unassignedEmployeeCount
      });
    }

    const openVacancies = vacancies.filter((vacancy) => (
      String(vacancy.VacancyStatus || "").trim().toLowerCase() === "open"
    ));

    return {
      company: { name: company.CompanyName },
      statistics: {
        totalEmployees: employees.length,
        activeEmployees: statusCounts.active,
        openVacancies: openVacancies.length,
        pendingApplications: countByStatus(applications, "ApplicationStatus", "pending"),
        pendingLeaveRequests: countByStatus(leaveRequests, "RequestStatus", "pending")
      },
      workforce: {
        departments: departmentWorkforce,
        statuses: [
          { type: "active", labelKey: "employerEmployeeStatusActive", count: statusCounts.active },
          { type: "onLeave", labelKey: "employerEmployeeStatusOnLeave", count: statusCounts.onLeave },
          { type: "inactive", labelKey: "employerEmployeeStatusInactive", count: statusCounts.inactive },
          { type: "other", labelKey: "employerEmployeeStatusOther", count: statusCounts.other }
        ]
      },
      vacancies: openVacancies.map((vacancy) => ({
        title: vacancy.VacancyTitle,
        applicationCount: applications.filter((application) => (
          application.JobVacancyID === vacancy.JobVacancyID
        )).length,
        status: "open"
      })),
      activities: auditLogs
        .filter((log) => typeof log.ActionDate === "string" && typeof log.ActionType === "string")
        .sort((left, right) => String(right.ActionDate).localeCompare(String(left.ActionDate)))
        .slice(0, 5)
        .map((log) => ({
          type: "auditEntry",
          messageKey: "employerActivityAuditEntry",
          subject: log.ActionType,
          occurredAt: log.ActionDate
        }))
    };
  }

  return { getDashboardOverview };
})();
