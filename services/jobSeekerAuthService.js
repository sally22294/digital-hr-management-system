(function () {
  // Demo only: this service never stores or verifies passwords.
  const STORAGE_KEY = "digitalHrJobSeekerAuth.v1";

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function isValidCvMetadata(metadata) {
    if (metadata === null || metadata === undefined) return true;
    if (!metadata || typeof metadata !== "object") return false;
    const extension = String(metadata.fileExtension || "").toLowerCase();
    return typeof metadata.fileName === "string" &&
      metadata.fileName.length > 0 &&
      metadata.fileName.length <= 255 &&
      Number.isSafeInteger(metadata.fileSizeBytes) &&
      metadata.fileSizeBytes > 0 &&
      metadata.fileSizeBytes <= 5 * 1024 * 1024 &&
      ["pdf", "doc", "docx"].includes(extension) &&
      typeof metadata.fileType === "string";
  }

  function isValidProfile(candidate) {
    const optionalLengths = { location: 120, headline: 160, summary: 1200 };
    const aliases = candidate && candidate.emailAliases;
    return Boolean(candidate) &&
      typeof candidate.fullName === "string" &&
      candidate.fullName.trim().length > 0 &&
      candidate.fullName.length <= 120 &&
      typeof candidate.email === "string" &&
      isValidEmail(candidate.email) &&
      candidate.email === normalizeEmail(candidate.email) &&
      typeof candidate.phone === "string" &&
      candidate.phone.length <= 40 &&
      Object.keys(optionalLengths).every((key) =>
        candidate[key] === undefined ||
        (typeof candidate[key] === "string" && candidate[key].length <= optionalLengths[key])
      ) &&
      (aliases === undefined || (Array.isArray(aliases) &&
        aliases.every((email) => typeof email === "string" &&
          isValidEmail(email) && email === normalizeEmail(email) && email !== candidate.email) &&
        new Set(aliases).size === aliases.length)) &&
      isValidCvMetadata(candidate.cvMetadata);
  }

  function normalizeProfile(candidate) {
    return Object.assign({}, candidate, {
      location: candidate.location || "",
      headline: candidate.headline || "",
      summary: candidate.summary || "",
      emailAliases: Array.isArray(candidate.emailAliases) ? candidate.emailAliases.slice() : [],
      cvMetadata: candidate.cvMetadata || null
    });
  }

  function readStore() {
    let raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      throw createServiceError("Mock candidate storage is unavailable.", "storage-unavailable");
    }

    if (raw === null) return { profiles: [], sessionEmail: null };

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError("Mock candidate storage contains invalid data.", "invalid-storage-data");
    }

    if (
      !state ||
      !Array.isArray(state.profiles) ||
      !(state.sessionEmail === null || typeof state.sessionEmail === "string")
    ) {
      throw createServiceError("Mock candidate storage has an invalid structure.", "invalid-storage-data");
    }
    if (state.profiles.some((candidate) => !isValidProfile(candidate))) {
      throw createServiceError("Mock candidate storage has an invalid profile.", "invalid-storage-data");
    }
    if (state.sessionEmail && !state.profiles.some((candidate) => candidate.email === state.sessionEmail)) {
      throw createServiceError("Mock candidate storage references a missing session profile.", "invalid-storage-data");
    }

    return state;
  }

  function writeStore(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      throw createServiceError("Mock candidate data could not be saved in this browser.", "storage-unavailable");
    }
  }

  function getCurrentCandidateFromStore(state) {
    if (!state.sessionEmail) return null;
    const profile = state.profiles.find(
      (candidate) => candidate.email === state.sessionEmail
    );
    return profile ? normalizeProfile(profile) : null;
  }

  window.HRJobSeekerAuthService = {
    register(profile) {
      const details = profile || {};
      const fullName = String(details.fullName || "").trim();
      const email = normalizeEmail(details.email);
      const phone = String(details.phone || "").trim();

      if (!fullName || !phone || !isValidEmail(email)) {
        return { ok: false, reason: "invalid-profile" };
      }

      const state = readStore();
      if (state.profiles.some((candidate) =>
        candidate.email === email || (candidate.emailAliases || []).includes(email)
      )) {
        return { ok: false, reason: "email-exists" };
      }

      const candidate = {
        fullName,
        email,
        phone,
        location: "",
        headline: "",
        summary: "",
        emailAliases: [],
        cvMetadata: null
      };
      state.profiles.push(candidate);
      state.sessionEmail = email;
      writeStore(state);
      return { ok: true, candidate: Object.assign({}, candidate) };
    },

    login(emailAddress) {
      const email = normalizeEmail(emailAddress);
      if (!isValidEmail(email)) return { ok: false, reason: "invalid-email" };

      const state = readStore();
      const candidate = state.profiles.find(
        (profile) => profile.email === email
      );
      if (!candidate) return { ok: false, reason: "account-not-found" };

      state.sessionEmail = candidate.email;
      writeStore(state);
      return { ok: true, candidate: Object.assign({}, candidate) };
    },

    getCurrentCandidate() {
      return getCurrentCandidateFromStore(readStore());
    },

    getCurrentCandidateEmails() {
      const candidate = this.getCurrentCandidate();
      return candidate ? [candidate.email].concat(candidate.emailAliases) : [];
    },

    getProfileCount() {
      return readStore().profiles.length;
    },

    updateCurrentCandidate(details) {
      const input = details || {};
      const state = readStore();
      const candidate = getCurrentCandidateFromStore(state);
      if (!candidate) return { ok: false, reason: "not-authenticated" };

      const fullName = String(input.fullName || "").trim();
      const email = normalizeEmail(input.email);
      if (!fullName || fullName.length > 120 || email.length > 254 || !isValidEmail(email)) {
        return { ok: false, reason: "invalid-profile" };
      }

      const anotherCandidateUsesEmail = state.profiles.some((profile) =>
        profile.email !== candidate.email &&
        (profile.email === email || (profile.emailAliases || []).includes(email))
      );
      if (anotherCandidateUsesEmail) return { ok: false, reason: "email-exists" };

      const profile = state.profiles.find((item) => item.email === candidate.email);
      const emailAliases = (profile.emailAliases || []).slice();
      if (email !== profile.email && !emailAliases.includes(profile.email)) {
        emailAliases.push(profile.email);
      }
      const updated = Object.assign({}, profile, {
        fullName,
        email,
        phone: String(input.phone || "").trim(),
        location: String(input.location || "").trim(),
        headline: String(input.headline || "").trim(),
        summary: String(input.summary || "").trim(),
        emailAliases: emailAliases.filter((alias) => alias !== email)
      });
      if (!isValidProfile(updated)) return { ok: false, reason: "invalid-profile" };

      state.profiles[state.profiles.indexOf(profile)] = updated;
      state.sessionEmail = email;
      writeStore(state);
      return { ok: true, candidate: normalizeProfile(updated) };
    },

    updateCurrentCandidateCv(fileMetadata) {
      const state = readStore();
      const candidate = getCurrentCandidateFromStore(state);
      if (!candidate) return { ok: false, reason: "not-authenticated" };

      const input = fileMetadata || {};
      const rawName = String(input.fileName || "").split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g, "").trim();
      const extension = rawName.split(".").pop().toLowerCase();
      const metadata = {
        fileName: rawName,
        fileSizeBytes: input.fileSizeBytes,
        fileType: String(input.fileType || ""),
        fileExtension: extension
      };
      if (!isValidCvMetadata(metadata)) return { ok: false, reason: "invalid-cv" };

      const profile = state.profiles.find((item) => item.email === candidate.email);
      profile.cvMetadata = metadata;
      writeStore(state);
      return { ok: true, candidate: normalizeProfile(profile) };
    },

    removeCurrentCandidateCv() {
      const state = readStore();
      const candidate = getCurrentCandidateFromStore(state);
      if (!candidate) return { ok: false, reason: "not-authenticated" };
      const profile = state.profiles.find((item) => item.email === candidate.email);
      profile.cvMetadata = null;
      writeStore(state);
      return { ok: true, candidate: normalizeProfile(profile) };
    },

    isAuthenticated() {
      return Boolean(this.getCurrentCandidate());
    },

    logout() {
      const state = readStore();
      if (!state.sessionEmail) return;
      state.sessionEmail = null;
      writeStore(state);
    }
  };
})();
