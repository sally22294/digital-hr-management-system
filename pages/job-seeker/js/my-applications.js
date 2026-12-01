(function () {
  const pages = window.HRJobSeekerPages;
  if (!pages) return;

  function mount(root) {
    const content = root.querySelector("#jobSeekerApplicationsContent") || root;
    const standalone = root === pages.root;
    const loginHref = standalone ? "./login.html" : "./pages/job-seeker/login.html";
    const jobsHref = standalone ? "../public/jobs.html" : "./pages/public/jobs.html";
    let applications = [];
    let isSignedIn = false;
    let loadError = false;

    function makeTextElement(tagName, className, text) {
      const element = document.createElement(tagName);
      if (className) element.className = className;
      element.textContent = text;
      return element;
    }

    function makeMetadata(labelKey, value) {
      const item = document.createElement("div");
      item.className = "job-seeker-application__metadata-item";
      const term = makeTextElement("dt", "", pages.translate(labelKey));
      term.dataset.i18n = labelKey;
      item.append(term, makeTextElement("dd", "", value));
      return item;
    }

    function renderApplicationCard(entry) {
      const record = entry.application;
      const vacancy = entry.vacancy;
      const labels = vacancy
        ? pages.getVacancyLabels(vacancy)
        : {
            title: pages.translate("jobSeekerVacancyUnavailable"),
            company: "",
            department: "",
            location: "",
            employmentType: ""
          };
      const article = document.createElement("article");
      article.className = "job-seeker-application-card";

      const header = document.createElement("div");
      header.className = "job-seeker-application-card__header";
      const statusKeys = {
        submitted: "jobSeekerStatusSubmitted",
        pending: "jobSeekerStatusPending",
        accepted: "jobSeekerStatusAccepted",
        rejected: "jobSeekerStatusRejected"
      };
      const statusKey = statusKeys[record.status] || "jobSeekerStatusUnavailable";
      header.append(
        makeTextElement("h2", "", labels.title),
        makeTextElement("span", "job-seeker-status-pill", pages.translate(statusKey))
      );
      header.querySelector(".job-seeker-status-pill").dataset.i18n = statusKey;
      article.appendChild(header);

      if (labels.company) {
        const company = makeTextElement("p", "job-seeker-application-card__company", labels.company);
        if (vacancy.display.companyNameKey) company.dataset.i18n = vacancy.display.companyNameKey;
        article.appendChild(company);
      }

      const metadata = document.createElement("dl");
      metadata.className = "job-seeker-application__metadata";
      metadata.append(
        makeMetadata("jobSeekerApplicationDate", pages.formatDate(record.submittedAt)),
        makeMetadata("jobSeekerCvFile", record.cvFileName),
        makeMetadata("jobSeekerDepartment", labels.department || pages.translate("jobSeekerValueUnavailable")),
        makeMetadata("jobSeekerLocation", labels.location || pages.translate("jobSeekerValueUnavailable"))
      );
      article.appendChild(metadata);

      const actions = document.createElement("div");
      actions.className = "job-seeker-application-card__actions";
      if (vacancy) {
        const jobLink = document.createElement("a");
        jobLink.className = "public-text-link";
        jobLink.href = (standalone ? "../public/job-details.html" : "./pages/public/job-details.html")
          + "?id=" + encodeURIComponent(record.jobVacancyId);
        jobLink.dataset.i18n = "jobSeekerViewJob";
        jobLink.textContent = pages.translate("jobSeekerViewJob");
        actions.appendChild(jobLink);
      }
      article.appendChild(actions);
      return article;
    }

    function render() {
      content.replaceChildren();

      if (!isSignedIn) {
        pages.renderState(
          content,
          "jobSeekerSignInRequiredTitle",
          "jobSeekerSignInRequiredText",
          "jobSeekerGoToSignIn",
          loginHref
        );
        return;
      }

      if (loadError) {
        pages.renderState(
          content,
          "jobSeekerErrorTitle",
          "jobSeekerLoadError",
          "jobSeekerBrowseJobs",
          jobsHref
        );
        return;
      }

      if (!applications.length) {
        pages.renderState(
          content,
          "jobSeekerApplicationsEmptyTitle",
          "jobSeekerApplicationsEmptyText",
          "jobSeekerBrowseJobs",
          jobsHref
        );
        return;
      }

      const list = document.createElement("div");
      list.className = "job-seeker-applications-list";
      applications.forEach((entry) => list.appendChild(renderApplicationCard(entry)));
      content.appendChild(list);
    }

    async function initialize() {
      try {
        const candidate = window.HRJobSeekerAuthService.getCurrentCandidate();
        root.querySelectorAll("[data-job-seeker-candidate-name]").forEach((item) => {
          item.textContent = candidate ? candidate.fullName : "";
        });
        root.querySelectorAll("[data-job-seeker-logout]").forEach((button) => {
          button.hidden = !candidate;
          button.addEventListener("click", () => {
            try {
              window.HRJobSeekerAuthService.logout();
              if (standalone) window.location.assign("./login.html");
              else window.location.hash = "#job-seeker";
            } catch (error) {
              console.error("Could not end the mock candidate session.", error);
              loadError = true;
              render();
            }
          });
        });
        if (!candidate) {
          render();
          return;
        }

        isSignedIn = true;
        applications = await window.HRJobApplicationService.getMyApplications();
        render();
      } catch (error) {
        console.error("Could not load mock job applications.", error);
        loadError = true;
        render();
      }
    }

    window.addEventListener("hr:languagechange", render);
    window.addEventListener("hr:before-route-change", () => window.removeEventListener("hr:languagechange", render), { once: true });
    initialize();
  }

  window.HRJobSeekerApplications = { mount };
  if (pages.root && pages.root.dataset.jobSeekerPage === "applications") {
    mount(pages.root);
  }
})();
