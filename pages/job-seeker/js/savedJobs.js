(function () {
  function makeText(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  }

  function mount(root) {
    if (!window.HRJobSeekerPortal.requireCandidate(root)) return;
    const list = root.querySelector("[data-job-seeker-saved-list]");
    const state = root.querySelector("[data-job-seeker-state]");
    let entries = [];

    function render() {
      list.replaceChildren();
      if (!entries.length) {
        window.HRJobSeekerPortal.renderState(
          list,
          "jobSeekerSavedJobsEmptyTitle",
          "jobSeekerSavedJobsEmptyText",
          "jobSeekerBrowseJobs",
          "./pages/public/jobs.html"
        );
        return;
      }

      entries.forEach((entry) => {
        const card = document.createElement("article");
        card.className = "job-seeker-saved-card";
        const vacancy = entry.vacancy;
        if (vacancy) {
          const labels = window.HRJobSeekerPages.getVacancyLabels(vacancy);
          const heading = makeText("h2", "", labels.title);
          const company = makeText("p", "job-seeker-application-card__company", labels.company);
          if (vacancy.display.companyNameKey) company.dataset.i18n = vacancy.display.companyNameKey;
          card.append(heading, company);
          const metadata = makeText(
            "p",
            "job-seeker-saved-card__metadata",
            [labels.department, labels.location].filter(Boolean).join(" · ")
          );
          card.appendChild(metadata);
          const link = makeText("a", "public-text-link", window.HRJobSeekerPortal.translate("jobSeekerViewJob"));
          link.href = "./pages/public/job-details.html?id=" + encodeURIComponent(entry.vacancyId);
          link.dataset.i18n = "jobSeekerViewJob";
          card.appendChild(link);
        } else {
          card.appendChild(makeText("h2", "", window.HRJobSeekerPortal.translate("jobSeekerVacancyUnavailable")));
          card.appendChild(makeText("p", "job-seeker-saved-card__metadata", String(entry.vacancyId)));
        }
        const remove = makeText("button", "ui-button ui-button--secondary", window.HRJobSeekerPortal.translate("jobSeekerSavedJobsRemove"));
        remove.type = "button";
        remove.dataset.i18n = "jobSeekerSavedJobsRemove";
        remove.addEventListener("click", () => {
          try {
            window.HRJobSeekerSavedJobsService.remove(entry.vacancyId);
            entries = entries.filter((item) => item.vacancyId !== entry.vacancyId);
            render();
          } catch (error) {
            console.error("Could not remove a saved vacancy.", error);
            window.HRJobSeekerPortal.renderState(state, "jobSeekerErrorTitle", "jobSeekerStorageError");
            state.hidden = false;
          }
        });
        card.appendChild(remove);
        list.appendChild(card);
      });
    }

    window.addEventListener("hr:languagechange", render);
    window.addEventListener("hr:before-route-change", () => window.removeEventListener("hr:languagechange", render), { once: true });

    window.HRJobSeekerSavedJobsService.getSavedJobs()
      .then((results) => {
        entries = results;
        render();
      })
      .catch((error) => {
        console.error("Could not load saved vacancies.", error);
        window.HRJobSeekerPortal.renderState(state, "jobSeekerErrorTitle", "jobSeekerLoadError");
        list.hidden = true;
      });
  }

  window.HRJobSeekerSavedJobs = { mount };
})();
