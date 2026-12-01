const publicVacancyMockUrl = new URL(
  "../mock/recruitment/publicVacancies.json",
  document.currentScript.src
).href;

window.HRPublicSiteService = {
  async getLatestVacancies() {
    const response = await fetch(publicVacancyMockUrl);
    if (!response.ok) {
      throw new Error("Unable to load public vacancy mock data (" + response.status + ").");
    }

    const mockData = await response.json();
    const vacancies = Array.isArray(mockData.JobVacancies) ? mockData.JobVacancies : [];
    const displayData = Array.isArray(mockData.PublicVacancyDisplayData)
      ? mockData.PublicVacancyDisplayData
      : [];
    const positions = Array.isArray(mockData.JobPositions) ? mockData.JobPositions : [];
    const departments = Array.isArray(mockData.Departments) ? mockData.Departments : [];
    const branches = Array.isArray(mockData.Branches) ? mockData.Branches : [];

    return vacancies.map((vacancy) => {
      const display = displayData.find(
        (item) => item.jobVacancyId === vacancy.JobVacancyID
      );
      const position = positions.find(
        (item) => item.JobPositionID === vacancy.JobPositionID
      );
      const department = position && departments.find(
        (item) => item.DepartmentID === position.DepartmentID
      );
      const branch = branches.find(
        (item) => item.BranchID === vacancy.BranchID
      );

      if (!display || !position || !department || !branch) {
        throw new Error("Public vacancy " + vacancy.JobVacancyID + " has an unresolved mock relationship.");
      }

      return { vacancy, display, position, department, branch };
    });
  },

  async getVacancyById(id) {
    if (!/^\d+$/.test(String(id || ""))) return null;

    const vacancyId = Number(id);
    if (!Number.isSafeInteger(vacancyId)) return null;

    const vacancies = await this.getLatestVacancies();
    return vacancies.find(
      (item) => item.display.jobVacancyId === vacancyId
    ) || null;
  }
};
