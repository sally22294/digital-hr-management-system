(function () {
  function makeStat(labelKey, value) {
    const card = document.createElement("article");
    card.className = "job-seeker-portal-stat";
    const label = document.createElement("h2");
    label.dataset.i18n = labelKey;
    label.textContent = window.HRJobSeekerPortal.translate(labelKey);
    const count = document.createElement("p");
    count.textContent = new Intl.NumberFormat(window.HRLocalization.getLanguage()).format(value);
    card.append(label, count);
    return card;
  }

  function statusLabel(status) {
    const keys = {
      submitted: "jobSeekerStatusSubmitted",
      pending: "jobSeekerStatusPending",
      accepted: "jobSeekerStatusAccepted",
      rejected: "jobSeekerStatusRejected"
    };
    const key = keys[status] || "jobSeekerStatusUnavailable";
    return window.HRJobSeekerPortal.translate(key);
  }

  function mount(root) {
    const candidate = window.HRJobSeekerPortal.requireCandidate(root);
    if (!candidate) return;

    const stats = root.querySelector("[data-job-seeker-statistics]");
    const recent = root.querySelector("[data-job-seeker-recent]");
    let entries = [];

    function render() {
      const applications = entries.map((entry) => entry.application);
      const counts = {
        total: applications.length,
        pending: applications.filter((record) => record.status === "submitted" || record.status === "pending").length,
        accepted: applications.filter((record) => record.status === "accepted").length,
        rejected: applications.filter((record) => record.status === "rejected").length
      };
      stats.replaceChildren(
        makeStat("jobSeekerTotalApplications", counts.total),
        makeStat("jobSeekerPendingApplications", counts.pending)
      );
      if (applications.some((record) => record.status === "accepted")) {
        stats.appendChild(makeStat("jobSeekerAcceptedApplications", counts.accepted));
      }
      stats.appendChild(makeStat("jobSeekerRejectedApplications", counts.rejected));
      recent.replaceChildren();

      if (!entries.length) {
        window.HRJobSeekerPortal.renderState(
          recent,
          "jobSeekerApplicationsEmptyTitle",
          "jobSeekerApplicationsEmptyText",
          "jobSeekerBrowseJobs",
          "./pages/public/jobs.html"
        );
        return;
      }

      entries.slice(0, 3).forEach((entry) => {
        const record = entry.application;
        const vacancy = entry.vacancy;
        const card = document.createElement("article");
        card.className = "job-seeker-recent-card";
        const title = document.createElement("h3");
        const labels = vacancy
          ? window.HRJobSeekerPages.getVacancyLabels(vacancy)
          : { title: window.HRJobSeekerPortal.translate("jobSeekerVacancyUnavailable"), company: "" };
        title.textContent = labels.title;
        card.appendChild(title);
        if (labels.company) {
          const company = document.createElement("p");
          company.textContent = labels.company;
          company.dataset.i18n = vacancy.display.companyNameKey;
          card.appendChild(company);
        }
        const status = document.createElement("span");
        status.className = "job-seeker-status-pill";
        status.textContent = statusLabel(record.status);
        card.appendChild(status);
        const submitted = document.createElement("p");
        submitted.textContent = window.HRJobSeekerPortal.translate("jobSeekerApplicationDate")
          + ": " + window.HRJobSeekerPages.formatDate(record.submittedAt);
        card.appendChild(submitted);
        if (vacancy) {
          const link = document.createElement("a");
          link.className = "public-text-link";
          link.href = "#job-seeker-applications";
          link.dataset.i18n = "jobSeekerViewAllApplications";
          link.textContent = window.HRJobSeekerPortal.translate("jobSeekerViewAllApplications");
          card.appendChild(link);
        }
        recent.appendChild(card);
      });
    }

    window.addEventListener("hr:languagechange", render);
    window.addEventListener("hr:before-route-change", () => window.removeEventListener("hr:languagechange", render), { once: true });

    window.HRJobApplicationService.getMyApplications()
      .then((results) => {
        entries = results;
        render();
      })
      .catch((error) => {
        console.error("Could not load candidate dashboard applications.", error);
        window.HRJobSeekerPortal.renderState(root.querySelector("[data-job-seeker-state]"), "jobSeekerErrorTitle", "jobSeekerLoadError");
        root.querySelector("[data-job-seeker-content]").hidden = true;
      });
  }

  window.HRJobSeekerDashboard = { mount };
})();
