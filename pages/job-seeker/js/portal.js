(function () {
  const translate = (key) => window.HRLocalization.translate(key);

  function renderState(container, titleKey, descriptionKey, actionKey, href) {
    const state = window.HRFeedback.createEmptyState({
      icon: "!",
      title: translate(titleKey),
      titleKey,
      description: translate(descriptionKey),
      descriptionKey
    });
    if (actionKey && href) {
      const link = document.createElement("a");
      link.className = "public-button public-button--gold";
      link.href = href;
      link.dataset.i18n = actionKey;
      link.textContent = translate(actionKey);
      state.appendChild(link);
    }
    container.hidden = false;
    container.replaceChildren(state);
  }

  function showMessage(container, key, type) {
    const message = window.HRFeedback.createAlert({
      type: type || "success",
      title: translate(type === "error" ? "jobSeekerErrorTitle" : "jobSeekerSavedTitle"),
      message: translate(key)
    });
    const title = message.querySelector(".ui-alert__title");
    const description = message.querySelector(".ui-alert__message");
    if (title) title.dataset.i18n = type === "error" ? "jobSeekerErrorTitle" : "jobSeekerSavedTitle";
    if (description) description.dataset.i18n = key;
    container.replaceChildren(message);
  }

  function requireCandidate(root) {
    const state = root.querySelector("[data-job-seeker-state]");
    const content = root.querySelector("[data-job-seeker-content]");
    try {
      const candidate = window.HRJobSeekerAuthService.getCurrentCandidate();
      if (!candidate) {
        content.hidden = true;
        renderState(
          state,
          "jobSeekerPortalSignInRequiredTitle",
          "jobSeekerPortalSignInRequiredText",
          "jobSeekerGoToSignIn",
          "./pages/job-seeker/login.html"
        );
        return null;
      }
      state.hidden = true;
      content.hidden = false;
      root.querySelectorAll("[data-job-seeker-candidate-name]").forEach((item) => {
        item.textContent = candidate.fullName;
      });
      root.querySelectorAll("[data-job-seeker-logout]").forEach((button) => {
        button.addEventListener("click", () => {
          try {
            window.HRJobSeekerAuthService.logout();
            window.location.hash = "#job-seeker";
          } catch (error) {
            console.error("Could not end the mock candidate session.", error);
            showMessage(state, "jobSeekerStorageError", "error");
            state.hidden = false;
          }
        });
      });
      return candidate;
    } catch (error) {
      console.error("Could not read the mock candidate session.", error);
      content.hidden = true;
      renderState(state, "jobSeekerErrorTitle", "jobSeekerStorageError");
      return null;
    }
  }

  window.HRJobSeekerPortal = {
    translate,
    renderState,
    showMessage,
    requireCandidate
  };
})();
