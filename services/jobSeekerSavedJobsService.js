(function () {
  const STORAGE_KEY = "digitalHrJobSeekerSavedJobs.v1";
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function serviceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function readStore() {
    let raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      throw serviceError("Saved job storage is unavailable.", "storage-unavailable");
    }

    if (raw === null) return { byCandidate: {} };
    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw serviceError("Saved job storage contains invalid data.", "invalid-storage-data");
    }
    if (!state || !state.byCandidate || typeof state.byCandidate !== "object"
      || Array.isArray(state.byCandidate)) {
      throw serviceError("Saved job storage has an invalid structure.", "invalid-storage-data");
    }
    Object.keys(state.byCandidate).forEach((email) => {
      const ids = state.byCandidate[email];
      if (!EMAIL_PATTERN.test(email) || email !== email.toLowerCase() ||
        !Array.isArray(ids) || ids.some((id) => !Number.isSafeInteger(id) || id < 0) ||
        new Set(ids).size !== ids.length) {
        throw serviceError("Saved job storage has an invalid structure.", "invalid-storage-data");
      }
    });
    return state;
  }

  function writeStore(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      throw serviceError("Saved jobs could not be saved in this browser.", "storage-unavailable");
    }
  }

  function parseId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id >= 0 ? id : null;
  }

  function getCandidate() {
    return window.HRJobSeekerAuthService.getCurrentCandidate();
  }

  function getCandidateIds(state, candidate) {
    return Array.from(new Set([candidate.email].concat(candidate.emailAliases || [])
      .reduce((ids, email) => ids.concat(state.byCandidate[email] || []), [])));
  }

  window.HRJobSeekerSavedJobsService = {
    async getSavedJobs() {
      const candidate = getCandidate();
      if (!candidate) return [];
      const ids = getCandidateIds(readStore(), candidate);
      const entries = await Promise.all(ids.map(async (vacancyId) => ({
        vacancyId,
        vacancy: await window.HRPublicSiteService.getVacancyById(vacancyId)
      })));
      return entries;
    },

    async isSaved(vacancyId) {
      const id = parseId(vacancyId);
      const candidate = getCandidate();
      return id !== null && Boolean(candidate) && getCandidateIds(readStore(), candidate).includes(id);
    },

    async save(vacancyId) {
      const candidate = getCandidate();
      if (!candidate) return { ok: false, reason: "not-authenticated" };
      const id = parseId(vacancyId);
      if (id === null) return { ok: false, reason: "job-not-found" };
      const vacancy = await window.HRPublicSiteService.getVacancyById(id);
      if (!vacancy) return { ok: false, reason: "job-not-found" };
      const state = readStore();
      const ids = getCandidateIds(state, candidate);
      if (ids.includes(id)) return { ok: false, reason: "already-saved" };
      ids.push(id);
      (candidate.emailAliases || []).forEach((email) => { delete state.byCandidate[email]; });
      state.byCandidate[candidate.email] = ids;
      writeStore(state);
      return { ok: true, vacancy };
    },

    remove(vacancyId) {
      const candidate = getCandidate();
      if (!candidate) return false;
      const id = parseId(vacancyId);
      if (id === null) return false;
      const state = readStore();
      const ids = getCandidateIds(state, candidate);
      if (!ids.includes(id)) return false;
      (candidate.emailAliases || []).forEach((email) => { delete state.byCandidate[email]; });
      const remaining = ids.filter((savedId) => savedId !== id);
      if (remaining.length) state.byCandidate[candidate.email] = remaining;
      else delete state.byCandidate[candidate.email];
      writeStore(state);
      return true;
    }
  };
})();
