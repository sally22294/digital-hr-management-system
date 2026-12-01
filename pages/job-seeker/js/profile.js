(function () {
  function mount(root) {
    let candidate = window.HRJobSeekerPortal.requireCandidate(root);
    if (!candidate) return;

    const form = root.querySelector("[data-job-seeker-profile-form]");
    const message = root.querySelector("[data-job-seeker-message]");
    const fields = ["fullName", "email", "phone", "location", "headline", "summary"];

    function fillForm() {
      fields.forEach((name) => {
        form.elements[name].value = candidate[name] || "";
      });
    }

    fillForm();
    form.addEventListener("input", () => message.replaceChildren());
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const email = form.elements.email.value.trim();
      if (!form.elements.fullName.value.trim() || !email || !form.elements.email.validity.valid) {
        window.HRJobSeekerPortal.showMessage(
          message,
          !email || !form.elements.email.validity.valid ? "jobSeekerEmailInvalid" : "jobSeekerNameRequired",
          "error"
        );
        return;
      }

      let result;
      try {
        result = window.HRJobSeekerAuthService.updateCurrentCandidate({
          fullName: form.elements.fullName.value,
          email,
          phone: form.elements.phone.value,
          location: form.elements.location.value,
          headline: form.elements.headline.value,
          summary: form.elements.summary.value
        });
      } catch (error) {
        console.error("Could not save the candidate profile.", error);
        window.HRJobSeekerPortal.showMessage(message, "jobSeekerStorageError", "error");
        return;
      }
      if (!result.ok) {
        window.HRJobSeekerPortal.showMessage(
          message,
          result.reason === "email-exists" ? "jobSeekerEmailExists" : "jobSeekerProfileInvalid",
          "error"
        );
        return;
      }
      candidate = result.candidate;
      root.querySelectorAll("[data-job-seeker-candidate-name]").forEach((item) => {
        item.textContent = candidate.fullName;
      });
      window.HRJobSeekerPortal.showMessage(message, "jobSeekerProfileUpdated");
    });
  }

  window.HRJobSeekerProfile = { mount };
})();
