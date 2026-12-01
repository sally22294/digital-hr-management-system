(function () {
  const pages = window.HRJobSeekerPages;
  if (!pages || pages.root.dataset.jobSeekerPage !== "apply") return;

  const root = pages.root;
  const state = root.querySelector("#jobSeekerApplyState");
  const panel = root.querySelector("#jobSeekerApplyCard");
  const form = root.querySelector("#jobSeekerApplicationForm");
  const status = root.querySelector("#jobSeekerApplyStatus");
  const fileInput = form.elements.cvFile;
  const fileError = root.querySelector("#cvFileError");
  const filePreview = root.querySelector("#jobSeekerCvPreview");
  const fileName = root.querySelector("#jobSeekerCvName");
  const fileSize = root.querySelector("#jobSeekerCvSize");
  const removeFileButton = root.querySelector("#jobSeekerRemoveCv");
  const maxSizeHelp = root.querySelector("#jobSeekerCvHelp");
  let vacancy = null;
  let vacancyId = null;
  let selectedFile = null;

  function renderFileHelp() {
    const megabytes = pages.translate("jobSeekerMegabytes");
    const maxSize = pages.formatBytes(window.HRJobApplicationService.maxCvFileSizeBytes)
      .replace(" " + megabytes, "");
    maxSizeHelp.textContent = pages
      .translate("jobSeekerCvHelp")
      .replace("{maxSize}", maxSize + " " + megabytes);
  }

  function setFileError(key) {
    const hasError = Boolean(key);
    fileInput.setAttribute("aria-invalid", String(hasError));
    fileError.hidden = !hasError;
    fileError.textContent = hasError ? pages.translate(key) : "";
    if (hasError) fileError.dataset.i18n = key;
    else delete fileError.dataset.i18n;
  }

  function renderSelectedFile() {
    if (!selectedFile) {
      filePreview.hidden = true;
      fileName.textContent = "";
      fileSize.textContent = "";
      return;
    }

    filePreview.hidden = false;
    fileName.textContent = selectedFile.name;
    fileSize.textContent = pages.formatBytes(selectedFile.size);
  }

  function fileErrorKey(reason) {
    const keys = {
      "missing-file": "jobSeekerCvRequired",
      "unsupported-file": "jobSeekerCvUnsupported",
      "empty-file": "jobSeekerCvEmpty",
      "file-too-large": "jobSeekerCvTooLarge"
    };
    return keys[reason] || "jobSeekerCvUnsupported";
  }

  function renderDuplicateState() {
    form.hidden = true;
    pages.renderState(
      state,
      "jobSeekerDuplicateTitle",
      "jobSeekerDuplicateText",
      "jobSeekerViewApplications",
      "./my-applications.html"
    );
    state.hidden = false;
  }

  function renderSubmissionSuccess() {
    panel.hidden = true;
    pages.renderState(
      state,
      "jobSeekerApplicationSuccessTitle",
      "jobSeekerApplicationSuccessText",
      "jobSeekerViewApplications",
      "./my-applications.html"
    );
    const jobsLink = document.createElement("a");
    jobsLink.className = "public-text-link job-seeker-state__secondary-link";
    jobsLink.href = "../public/jobs.html";
    jobsLink.dataset.i18n = "jobSeekerBrowseJobs";
    jobsLink.textContent = pages.translate("jobSeekerBrowseJobs");
    state.querySelector(".ui-empty-state").appendChild(jobsLink);
  }

  function renderPageError(titleKey, messageKey) {
    panel.hidden = true;
    pages.renderState(
      state,
      titleKey,
      messageKey,
      "jobSeekerBrowseJobs",
      "../public/jobs.html"
    );
  }

  function renderVacancy() {
    const labels = pages.getVacancyLabels(vacancy);
    root.querySelector("#jobSeekerApplyJobTitle").textContent = labels.title;
    root.querySelector("#jobSeekerApplyCompany").textContent =
      labels.company || pages.translate("jobSeekerCompanyUnavailable");
    root.querySelector("#jobSeekerApplyDepartment").textContent = labels.department;
    root.querySelector("#jobSeekerApplyLocation").textContent = labels.location;
    root.querySelector("#jobSeekerApplyEmploymentType").textContent = labels.employmentType;
    root.querySelector("#jobSeekerApplyJobLink").href =
      "../public/job-details.html?id=" + encodeURIComponent(vacancyId);
  }

  function renderCandidate(candidate) {
    root.querySelector("#jobSeekerApplyCandidateName").textContent = candidate.fullName;
    root.querySelector("#jobSeekerApplyCandidateEmail").textContent = candidate.email;
  }

  function renderLanguageDependentContent() {
    renderFileHelp();
    renderSelectedFile();
    if (vacancy) renderVacancy();
  }

  async function initialize() {
    try {
      const resolved = await pages.resolveVacancyContext();
      if (!resolved.provided || resolved.invalid) {
        renderPageError(
          resolved.provided ? "jobSeekerInvalidJobTitle" : "jobSeekerMissingJobTitle",
          resolved.provided ? "jobSeekerInvalidJobText" : "jobSeekerMissingJobText"
        );
        return;
      }

      vacancy = resolved.vacancy;
      vacancyId = resolved.id;

      const candidate = window.HRJobSeekerAuthService.getCurrentCandidate();
      if (!candidate) {
        window.location.replace(pages.withVacancyId("./login.html", vacancyId));
        return;
      }

      renderCandidate(candidate);
      renderVacancy();
      panel.hidden = false;
      state.hidden = true;

      if (window.HRJobApplicationService.hasApplicationForVacancy(vacancyId)) {
        renderDuplicateState();
        return;
      }
    } catch (error) {
      console.error("Could not prepare the job application page.", error);
      renderPageError("jobSeekerErrorTitle", "jobSeekerLoadError");
    }
  }

  fileInput.addEventListener("change", () => {
    selectedFile = fileInput.files && fileInput.files.length
      ? fileInput.files[0]
      : null;
    renderSelectedFile();

    const validation = window.HRJobApplicationService.validateCvFile(selectedFile);
    setFileError(validation.valid ? "" : fileErrorKey(validation.reason));
    status.replaceChildren();
  });

  removeFileButton.addEventListener("click", () => {
    fileInput.value = "";
    selectedFile = null;
    renderSelectedFile();
    setFileError("");
    status.replaceChildren();
    fileInput.focus();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.replaceChildren();
    const validation = window.HRJobApplicationService.validateCvFile(selectedFile);
    if (!validation.valid) {
      setFileError(fileErrorKey(validation.reason));
      pages.showAlert(status, "error", "jobSeekerValidationTitle", "jobSeekerValidationText");
      fileInput.focus();
      return;
    }

    setFileError("");
    try {
      const result = await window.HRJobApplicationService.submitApplication({
        vacancyId,
        file: selectedFile,
        coverLetter: form.elements.coverLetter.value
      });

      if (!result.ok) {
        if (result.reason === "duplicate-application") {
          renderDuplicateState();
          return;
        }
        const key = result.reason === "job-not-found"
          ? "jobSeekerInvalidJobText"
          : result.reason === "not-authenticated"
            ? "jobSeekerSessionRequired"
            : fileErrorKey(result.reason);
        pages.showAlert(status, "error", "jobSeekerApplicationErrorTitle", key);
        return;
      }

      selectedFile = null;
      fileInput.value = "";
      form.elements.coverLetter.value = "";
      renderSubmissionSuccess();
    } catch (error) {
      console.error("Mock application could not be saved.", error);
      pages.showAlert(status, "error", "jobSeekerErrorTitle", "jobSeekerStorageError");
    }
  });

  window.addEventListener("hr:languagechange", renderLanguageDependentContent);
  renderFileHelp();
  initialize();
})();
