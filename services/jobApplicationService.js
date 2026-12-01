(function () {
  // Mock records keep CV metadata only; the selected File object stays in page memory.
  const STORAGE_KEY = "digitalHrJobApplications.v1";
  const MAX_CV_FILE_SIZE_BYTES = 5 * 1024 * 1024;
  const ALLOWED_CV_EXTENSIONS = ["pdf", "doc", "docx"];

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function readApplications() {
    let raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      throw createServiceError("Mock application storage is unavailable.", "storage-unavailable");
    }

    if (raw === null) return [];

    let applications;
    try {
      applications = JSON.parse(raw);
    } catch (error) {
      throw createServiceError("Mock application storage contains invalid data.", "invalid-storage-data");
    }

    if (!Array.isArray(applications)) {
      throw createServiceError("Mock application storage has an invalid structure.", "invalid-storage-data");
    }
    if (applications.some((application) =>
      !application ||
      typeof application.candidateEmail !== "string" ||
      !Number.isSafeInteger(application.jobVacancyId) ||
      typeof application.submittedAt !== "string" ||
      typeof application.cvFileName !== "string" ||
      !Number.isFinite(application.cvFileSizeBytes) ||
      typeof application.cvFileType !== "string" ||
      typeof application.coverLetter !== "string" ||
      application.status !== "submitted"
    )) {
      throw createServiceError("Mock application storage has an invalid record.", "invalid-storage-data");
    }

    return applications;
  }

  function writeApplications(applications) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
    } catch (error) {
      throw createServiceError("Mock application data could not be saved in this browser.", "storage-unavailable");
    }
  }

  function getCandidateEmails() {
    const candidate = window.HRJobSeekerAuthService.getCurrentCandidate();
    return candidate
      ? [candidate.email].concat(candidate.emailAliases || [])
      : [];
  }

  function isValidVacancyId(id) {
    return /^\d+$/.test(String(id || "")) && Number.isSafeInteger(Number(id));
  }

  function validateCvFile(file) {
    if (!file || typeof file.name !== "string" || !Number.isFinite(file.size)) {
      return { valid: false, reason: "missing-file" };
    }

    const extension = file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_CV_EXTENSIONS.includes(extension)) {
      return { valid: false, reason: "unsupported-file" };
    }
    if (file.size <= 0) return { valid: false, reason: "empty-file" };
    if (file.size > MAX_CV_FILE_SIZE_BYTES) {
      return { valid: false, reason: "file-too-large" };
    }

    return {
      valid: true,
      metadata: {
        fileName: file.name,
        fileSizeBytes: file.size,
        fileType: file.type || "",
        fileExtension: extension
      }
    };
  }

  window.HRJobApplicationService = {
    maxCvFileSizeBytes: MAX_CV_FILE_SIZE_BYTES,
    validateCvFile,

    hasApplicationForVacancy(vacancyId) {
      const emails = getCandidateEmails();
      if (!emails.length || !isValidVacancyId(vacancyId)) return false;
      return readApplications().some(
        (application) =>
          emails.includes(application.candidateEmail) &&
          application.jobVacancyId === Number(vacancyId)
      );
    },

    async submitApplication(options) {
      const details = options || {};
      const candidateEmails = getCandidateEmails();
      const candidate = window.HRJobSeekerAuthService.getCurrentCandidate();
      if (!candidate || !candidateEmails.length) return { ok: false, reason: "not-authenticated" };
      if (!isValidVacancyId(details.vacancyId)) {
        return { ok: false, reason: "job-not-found" };
      }

      const vacancy = await window.HRPublicSiteService.getVacancyById(details.vacancyId);
      if (!vacancy) return { ok: false, reason: "job-not-found" };

      const fileResult = validateCvFile(details.file);
      if (!fileResult.valid) return { ok: false, reason: fileResult.reason };

      const applications = readApplications();
      const duplicate = applications.some(
        (application) =>
          candidateEmails.includes(application.candidateEmail) &&
          application.jobVacancyId === vacancy.display.jobVacancyId
      );
      if (duplicate) return { ok: false, reason: "duplicate-application" };

      const application = {
        candidateEmail: candidate.email,
        jobVacancyId: vacancy.display.jobVacancyId,
        submittedAt: new Date().toISOString(),
        cvFileName: fileResult.metadata.fileName,
        cvFileSizeBytes: fileResult.metadata.fileSizeBytes,
        cvFileType: fileResult.metadata.fileType,
        coverLetter: String(details.coverLetter || "").trim(),
        status: "submitted"
      };

      applications.push(application);
      writeApplications(applications);
      return { ok: true, application, vacancy };
    },

    async getMyApplications() {
      const candidateEmails = getCandidateEmails();
      if (!candidateEmails.length) return [];

      const applications = readApplications()
        .filter((application) => candidateEmails.includes(application.candidateEmail))
        .sort((left, right) => right.submittedAt.localeCompare(left.submittedAt));
      const vacancies = await window.HRPublicSiteService.getLatestVacancies();

      return applications.map((application) => ({
        application,
        vacancy: vacancies.find(
          (item) => item.display.jobVacancyId === application.jobVacancyId
        ) || null
      }));
    }
  };
})();
