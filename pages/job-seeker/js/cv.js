(function () {
  function mount(root) {
    let candidate = window.HRJobSeekerPortal.requireCandidate(root);
    if (!candidate) return;

    const form = root.querySelector("[data-job-seeker-cv-form]");
    const input = form.elements.cvFile;
    const preview = root.querySelector("[data-job-seeker-cv-preview]");
    const name = root.querySelector("[data-job-seeker-cv-name]");
    const details = root.querySelector("[data-job-seeker-cv-details]");
    const error = root.querySelector("[data-job-seeker-cv-error]");
    const message = root.querySelector("[data-job-seeker-message]");
    let selectedFile = null;

    function renderMetadata(metadata) {
      preview.hidden = !metadata;
      if (!metadata) {
        name.textContent = "";
        details.textContent = "";
        return;
      }
      name.textContent = metadata.fileName;
      details.textContent = [
        window.HRJobSeekerPages.formatBytes(metadata.fileSizeBytes),
        metadata.fileType || metadata.fileExtension.toUpperCase()
      ].join(" · ");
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

    function clearFileError() {
      error.hidden = true;
      error.textContent = "";
      delete error.dataset.i18n;
    }

    renderMetadata(candidate.cvMetadata);
    input.addEventListener("change", () => {
      selectedFile = input.files && input.files.length ? input.files[0] : null;
      message.replaceChildren();
      if (!selectedFile) {
        renderMetadata(candidate.cvMetadata);
        clearFileError();
        return;
      }
      const validation = window.HRJobApplicationService.validateCvFile(selectedFile);
      if (!validation.valid) {
        error.hidden = false;
        error.dataset.i18n = fileErrorKey(validation.reason);
        error.textContent = window.HRJobSeekerPortal.translate(error.dataset.i18n);
        renderMetadata(null);
        return;
      }
      clearFileError();
      renderMetadata({
        fileName: selectedFile.name,
        fileSizeBytes: selectedFile.size,
        fileType: selectedFile.type,
        fileExtension: selectedFile.name.split(".").pop().toUpperCase()
      });
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const validation = window.HRJobApplicationService.validateCvFile(selectedFile);
      if (!validation.valid) {
        error.hidden = false;
        error.dataset.i18n = fileErrorKey(validation.reason);
        error.textContent = window.HRJobSeekerPortal.translate(error.dataset.i18n);
        return;
      }
      let result;
      try {
        result = window.HRJobSeekerAuthService.updateCurrentCandidateCv({
          fileName: selectedFile.name,
          fileSizeBytes: selectedFile.size,
          fileType: selectedFile.type
        });
      } catch (serviceError) {
        console.error("Could not save CV metadata.", serviceError);
        window.HRJobSeekerPortal.showMessage(message, "jobSeekerStorageError", "error");
        return;
      }
      if (!result.ok) {
        window.HRJobSeekerPortal.showMessage(message, "jobSeekerCvUnsupported", "error");
        return;
      }
      candidate = result.candidate;
      selectedFile = null;
      input.value = "";
      clearFileError();
      renderMetadata(candidate.cvMetadata);
      window.HRJobSeekerPortal.showMessage(message, "jobSeekerCvSaved");
    });

    root.querySelector("[data-job-seeker-cv-remove]").addEventListener("click", () => {
      message.replaceChildren();
      if (selectedFile) {
        selectedFile = null;
        input.value = "";
        renderMetadata(candidate.cvMetadata);
        clearFileError();
        return;
      }
      let result;
      try {
        result = window.HRJobSeekerAuthService.removeCurrentCandidateCv();
      } catch (serviceError) {
        console.error("Could not remove CV metadata.", serviceError);
        window.HRJobSeekerPortal.showMessage(message, "jobSeekerStorageError", "error");
        return;
      }
      if (!result.ok) {
        window.HRJobSeekerPortal.showMessage(message, "jobSeekerStorageError", "error");
        return;
      }
      candidate = result.candidate;
      renderMetadata(null);
      window.HRJobSeekerPortal.showMessage(message, "jobSeekerCvRemoved");
    });
  }

  window.HRJobSeekerCv = { mount };
})();
