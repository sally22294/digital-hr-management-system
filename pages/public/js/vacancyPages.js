(function () {
  const root = document.querySelector("[data-vacancy-page]");
  if (!root) return null;

  const pageType = root.dataset.vacancyPage;
  const language = () => window.HRLocalization.getLanguage();
  const translate = (key) => window.HRLocalization.translate(key);
  const normalizeCode = (value) => String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  let vacancies = [];
  let activeVacancy = null;
  let loadError = false;
  let vacancyNotFound = false;

  function localizedCode(prefix, value) {
    const key = prefix + normalizeCode(value);
    const localized = translate(key);
    return localized === key ? String(value || "") : localized;
  }

  function makeTextElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    return element;
  }

  function makeMetadataItem(labelKey, value) {
    const item = document.createElement("div");
    item.className = "public-job-detail__metadata-item";
    item.append(
      makeTextElement("dt", "", translate(labelKey)),
      makeTextElement("dd", "", value)
    );
    return item;
  }

  function createEmptyState(titleKey, descriptionKey) {
    return window.HRFeedback.createEmptyState({
      icon: "!",
      title: translate(titleKey),
      titleKey,
      description: translate(descriptionKey),
      descriptionKey
    });
  }

  function createJobCard(item) {
    const article = document.createElement("article");
    article.className = "public-job-card";

    const top = document.createElement("div");
    top.className = "public-job-card__top";
    const departmentName = localizedCode("publicDepartment_", item.department.DepartmentName);
    const icon = makeTextElement(
      "span",
      "public-job-card__icon",
      departmentName.slice(0, 2)
    );
    icon.setAttribute("aria-hidden", "true");
    const type = makeTextElement(
      "span",
      "public-job-card__type",
      localizedCode("publicEmployment_", item.display.employmentType)
    );
    top.append(icon, type);

    const title = makeTextElement(
      "h3",
      "",
      localizedCode("publicPosition_", item.position.PositionName)
    );
    const company = document.createElement("p");
    company.className = "public-job-card__company";
    company.append(
      makeTextElement("span", "public-job-card__company-label", translate("publicJobCompanyLabel")),
      makeTextElement("strong", "", translate(item.display.companyNameKey))
    );

    const summary = makeTextElement(
      "p",
      "public-job-card__summary",
      item.display.summaryKey
        ? translate(item.display.summaryKey)
        : translate("publicJobNoDescription")
    );

    const metadata = document.createElement("div");
    metadata.className = "public-job-card__metadata";
    metadata.append(
      makeTextElement(
        "span",
        "public-job-card__meta-item",
        localizedCode("publicDepartment_", item.department.DepartmentName)
      ),
      makeTextElement(
        "span",
        "public-job-card__meta-item",
        localizedCode("publicBranch_", item.branch.BranchName)
      )
    );

    const footer = document.createElement("div");
    footer.className = "public-job-card__footer";
    const saveButton = makeTextElement("button", "public-button public-button--outline public-save-job-button", translate("jobSeekerSavedJobsAdd"));
    saveButton.type = "button";
    saveButton.dataset.vacancySave = String(item.display.jobVacancyId);
    saveButton.dataset.i18n = "jobSeekerSavedJobsAdd";
    saveButton.setAttribute("aria-pressed", "false");
    const link = document.createElement("a");
    link.href = "./job-details.html?id=" + encodeURIComponent(item.display.jobVacancyId);
    link.className = "public-text-link";
    link.append(
      document.createTextNode(translate("publicViewDetails")),
      document.createTextNode(" \u2192")
    );
    if (pageType === "listings") footer.appendChild(saveButton);
    footer.appendChild(link);
    article.append(top, title, company, summary, metadata, footer);
    return article;
  }

  function renderVacancyCards(container, items, emptyTitleKey, emptyTextKey) {
    container.replaceChildren();
    if (!items.length) {
      container.appendChild(createEmptyState(emptyTitleKey, emptyTextKey));
      return;
    }

    items.forEach((item) => container.appendChild(createJobCard(item)));
  }

  function renderCareers() {
    const list = root.querySelector("#publicFeaturedJobs");
    if (!list) return;

    if (loadError) {
      list.replaceChildren(window.HRFeedback.createAlert({
        type: "error",
        title: translate("publicJobsErrorTitle"),
        message: translate("publicJobsErrorText")
      }));
      return;
    }

    renderVacancyCards(
      list,
      vacancies.slice(0, 3),
      "publicJobsEmptyTitle",
      "publicJobsEmptyText"
    );
  }

  function currentFilterValues() {
    const form = root.querySelector("#publicJobsFilterForm");
    if (!form) return {};
    return {
      search: form.elements.search.value,
      department: form.elements.department.value,
      employmentType: form.elements.employmentType.value,
      location: form.elements.location.value
    };
  }

  function addFilterOptions(select, allLabelKey, items, selectedValue, valueForItem, labelForItem) {
    const allOption = document.createElement("option");
    allOption.value = "";
    allOption.textContent = translate(allLabelKey);
    select.replaceChildren(allOption);

    const seen = new Set();
    items.forEach((item) => {
      const value = String(valueForItem(item));
      if (seen.has(value)) return;
      seen.add(value);
      const option = document.createElement("option");
      option.value = value;
      option.textContent = labelForItem(item);
      select.appendChild(option);
    });

    select.value = selectedValue;
  }

  function populateFilters() {
    const form = root.querySelector("#publicJobsFilterForm");
    if (!form) return;

    const selected = currentFilterValues();
    addFilterOptions(
      form.elements.department,
      "publicJobsAllDepartments",
      vacancies,
      selected.department,
      (item) => item.department.DepartmentID,
      (item) => localizedCode("publicDepartment_", item.department.DepartmentName)
    );
    addFilterOptions(
      form.elements.employmentType,
      "publicJobsAllTypes",
      vacancies,
      selected.employmentType,
      (item) => item.display.employmentType,
      (item) => localizedCode("publicEmployment_", item.display.employmentType)
    );
    addFilterOptions(
      form.elements.location,
      "publicJobsAllLocations",
      vacancies,
      selected.location,
      (item) => item.branch.BranchID,
      (item) => localizedCode("publicBranch_", item.branch.BranchName)
    );
  }

  function vacancySearchText(item) {
    const keys = [
      item.display.companyNameKey,
      item.display.summaryKey,
      item.display.descriptionKey
    ];
    const detailKeys = (item.display.responsibilityKeys || [])
      .concat(item.display.requirementKeys || []);
    const values = [
      item.position.PositionName,
      localizedCode("publicPosition_", item.position.PositionName),
      item.department.DepartmentName,
      localizedCode("publicDepartment_", item.department.DepartmentName),
      item.branch.BranchName,
      localizedCode("publicBranch_", item.branch.BranchName),
      item.display.employmentType,
      localizedCode("publicEmployment_", item.display.employmentType)
    ];
    keys.concat(detailKeys).forEach((key) => values.push(translate(key)));
    return values.join(" ").toLocaleLowerCase(language());
  }

  function getFilteredVacancies() {
    const filters = currentFilterValues();
    const searchTerm = String(filters.search || "").trim().toLocaleLowerCase(language());
    return vacancies.filter((item) => {
      if (filters.department && String(item.department.DepartmentID) !== filters.department) return false;
      if (filters.employmentType && item.display.employmentType !== filters.employmentType) return false;
      if (filters.location && String(item.branch.BranchID) !== filters.location) return false;
      return !searchTerm || vacancySearchText(item).includes(searchTerm);
    });
  }

  function renderListings() {
    const list = root.querySelector("#publicJobsList");
    const count = root.querySelector("#publicJobsResultCount");
    if (!list || !count) return;

    if (loadError) {
      count.textContent = "";
      list.replaceChildren(window.HRFeedback.createAlert({
        type: "error",
        title: translate("publicJobsErrorTitle"),
        message: translate("publicJobsErrorText")
      }));
      return;
    }

    const filtered = getFilteredVacancies();
    const countText = translate(
      filtered.length === 1 ? "publicJobsResultCountSingular" : "publicJobsResultCount"
    );
    count.textContent = countText.replace(
      "{count}",
      new Intl.NumberFormat(language()).format(filtered.length)
    );
    renderVacancyCards(
      list,
      filtered,
      "publicJobsNoResultsTitle",
      "publicJobsNoResultsText"
    );
  }

  function appendListSection(parent, titleKey, itemKeys) {
    if (!Array.isArray(itemKeys) || !itemKeys.length) return;
    const section = document.createElement("section");
    section.className = "public-job-detail__section";
    section.appendChild(makeTextElement("h2", "", translate(titleKey)));
    const list = document.createElement("ul");
    itemKeys.forEach((key) => {
      list.appendChild(makeTextElement("li", "", translate(key)));
    });
    section.appendChild(list);
    parent.appendChild(section);
  }

  function renderDetailNotFound() {
    const content = root.querySelector("#publicJobDetail");
    if (!content) return;
    const wrapper = document.createElement("div");
    wrapper.className = "public-job-detail__not-found";
    wrapper.appendChild(createEmptyState(
      "publicJobNotFoundTitle",
      "publicJobNotFoundText"
    ));
    const link = makeTextElement("a", "public-button public-button--gold", translate("publicJobBackToListings"));
    link.href = "./jobs.html";
    wrapper.appendChild(link);
    content.replaceChildren(wrapper);
  }

  function renderDetailError() {
    const content = root.querySelector("#publicJobDetail");
    if (!content) return;
    content.replaceChildren(window.HRFeedback.createAlert({
      type: "error",
      title: translate("publicJobsErrorTitle"),
      message: translate("publicJobsErrorText")
    }));
  }

  function renderDetails() {
    const content = root.querySelector("#publicJobDetail");
    if (!content) return;
    if (loadError) {
      renderDetailError();
      return;
    }
    if (vacancyNotFound || !activeVacancy) {
      renderDetailNotFound();
      return;
    }

    const item = activeVacancy;
    const detail = document.createElement("article");
    detail.className = "public-job-detail__card";
    const header = document.createElement("header");
    header.className = "public-job-detail__header";
    const heading = document.createElement("div");
    const type = makeTextElement(
      "span",
      "public-job-card__type",
      localizedCode("publicEmployment_", item.display.employmentType)
    );
    heading.append(
      type,
      makeTextElement(
        "h2",
        "public-job-detail__title",
        localizedCode("publicPosition_", item.position.PositionName)
      ),
      makeTextElement("p", "public-job-detail__company", translate(item.display.companyNameKey))
    );
    header.appendChild(heading);

    const metadata = document.createElement("dl");
    metadata.className = "public-job-detail__metadata";
    metadata.append(
      makeMetadataItem("publicJobCompanyLabel", translate(item.display.companyNameKey)),
      makeMetadataItem("publicJobsDepartmentLabel", localizedCode("publicDepartment_", item.department.DepartmentName)),
      makeMetadataItem("publicJobsLocationLabel", localizedCode("publicBranch_", item.branch.BranchName)),
      makeMetadataItem("publicJobsTypeLabel", localizedCode("publicEmployment_", item.display.employmentType))
    );

    const body = document.createElement("div");
    body.className = "public-job-detail__body";
    const summary = document.createElement("div");
    summary.className = "public-job-detail__section";
    summary.append(
      makeTextElement("h2", "", translate("publicJobSummaryTitle")),
      makeTextElement(
        "p",
        "",
        item.display.summaryKey
          ? translate(item.display.summaryKey)
          : translate("publicJobNoDescription")
      )
    );
    const description = document.createElement("div");
    description.className = "public-job-detail__section";
    description.append(
      makeTextElement("h2", "", translate("publicJobDescriptionTitle")),
      makeTextElement(
        "p",
        "",
        item.display.descriptionKey
          ? translate(item.display.descriptionKey)
          : translate("publicJobNoDescription")
      )
    );
    body.append(summary, description);
    appendListSection(body, "publicJobResponsibilitiesTitle", item.display.responsibilityKeys);
    appendListSection(body, "publicJobRequirementsTitle", item.display.requirementKeys);
    appendListSection(body, "publicJobBenefitsTitle", item.display.benefitKeys);

    const cta = document.createElement("aside");
    cta.className = "public-job-detail__cta";
    const saveButton = makeTextElement("button", "public-button public-button--outline public-save-job-button", translate("jobSeekerSavedJobsAdd"));
    saveButton.type = "button";
    saveButton.dataset.vacancySave = String(item.display.jobVacancyId);
    saveButton.dataset.i18n = "jobSeekerSavedJobsAdd";
    saveButton.setAttribute("aria-pressed", "false");
    const apply = makeTextElement("a", "public-button public-button--gold", translate("publicJobApplyCta"));
    apply.href = "../job-seeker/apply.html?id=" + encodeURIComponent(item.display.jobVacancyId);
    cta.append(
      saveButton,
      apply,
      makeTextElement("p", "", translate("publicJobApplyDemoNote"))
    );

    detail.append(header, metadata, body, cta);
    content.replaceChildren(detail);
    document.title = localizedCode("publicPosition_", item.position.PositionName) + " | " + translate("appName");
  }

  function updateSaveButton(button, saved) {
    const key = saved ? "jobSeekerSavedJobsRemove" : "jobSeekerSavedJobsAdd";
    button.dataset.i18n = key;
    button.textContent = translate(key);
    button.setAttribute("aria-pressed", String(saved));
  }

  async function syncSaveButtons() {
    const buttons = root.querySelectorAll("[data-vacancy-save]");
    for (const button of buttons) {
      try {
        updateSaveButton(
          button,
          await window.HRJobSeekerSavedJobsService.isSaved(button.dataset.vacancySave)
        );
      } catch (error) {
        console.error("Could not read saved vacancies.", error);
        button.disabled = true;
        announceSavedJobFeedback("jobSeekerSavedJobsError");
      }
    }
  }

  function announceSavedJobFeedback(key) {
    let feedback = root.querySelector("[data-saved-jobs-feedback]");
    if (!feedback) {
      feedback = document.createElement("p");
      feedback.className = "public-save-job-feedback";
      feedback.setAttribute("role", "status");
      feedback.dataset.savedJobsFeedback = "";
      root.prepend(feedback);
    }
    feedback.dataset.i18n = key;
    feedback.textContent = translate(key);
    if (key === "jobSeekerSavedJobsSignIn") {
      const link = document.createElement("a");
      link.href = "../job-seeker/login.html";
      link.dataset.i18n = "jobSeekerGoToSignIn";
      link.textContent = translate("jobSeekerGoToSignIn");
      feedback.append(" ", link);
    }
  }

  root.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-vacancy-save]");
    if (!button || !root.contains(button)) return;
    event.preventDefault();
    button.disabled = true;
    try {
      const vacancyId = button.dataset.vacancySave;
      if (await window.HRJobSeekerSavedJobsService.isSaved(vacancyId)) {
        window.HRJobSeekerSavedJobsService.remove(vacancyId);
        announceSavedJobFeedback("jobSeekerSavedJobsRemoved");
        updateSaveButton(button, false);
      } else {
        const result = await window.HRJobSeekerSavedJobsService.save(vacancyId);
        if (!result.ok && result.reason === "already-saved") {
          announceSavedJobFeedback("jobSeekerSavedJobsAlready");
          updateSaveButton(button, true);
        } else if (!result.ok && result.reason === "not-authenticated") {
          announceSavedJobFeedback("jobSeekerSavedJobsSignIn");
        } else if (!result.ok) {
          announceSavedJobFeedback("jobSeekerSavedJobsError");
        } else {
          announceSavedJobFeedback("jobSeekerSavedJobsAdded");
          updateSaveButton(button, true);
        }
      }
    } catch (error) {
      console.error("Could not update saved vacancies.", error);
      announceSavedJobFeedback("jobSeekerSavedJobsError");
    } finally {
      button.disabled = false;
    }
  });

  function bindListingFilters() {
    const form = root.querySelector("#publicJobsFilterForm");
    if (!form) return;
    form.addEventListener("input", renderListings);
    form.addEventListener("change", renderListings);
    form.addEventListener("submit", (event) => event.preventDefault());
    form.addEventListener("reset", () => window.setTimeout(renderListings, 0));
  }

  function renderForCurrentLanguage() {
    if (pageType === "careers") {
      renderCareers();
    } else if (pageType === "listings") {
      populateFilters();
      renderListings();
    } else if (pageType === "details") {
      renderDetails();
    }
    syncSaveButtons();
  }

  async function load() {
    try {
      if (pageType === "details") {
        const id = new URLSearchParams(window.location.search).get("id");
        activeVacancy = id
          ? await window.HRPublicSiteService.getVacancyById(id)
          : null;
        vacancyNotFound = !activeVacancy;
      } else {
        vacancies = await window.HRPublicSiteService.getLatestVacancies();
      }
    } catch (error) {
      console.error("Could not load public vacancy information.", error);
      loadError = true;
    }

    if (pageType === "listings") populateFilters();
    renderForCurrentLanguage();
  }

  if (pageType === "listings") bindListingFilters();
  window.addEventListener("hr:languagechange", renderForCurrentLanguage);
  load();
})();
