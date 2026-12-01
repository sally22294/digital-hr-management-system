const employerCompanyProfileMockUrl = new URL(
  "../mock/employer/company-profile.json",
  document.currentScript.src
).href;
const employerCompanySettingsMockUrl = new URL(
  "../mock/employer/company-settings.json",
  document.currentScript.src
).href;

window.HREmployerCompanyService = (function () {
  const profileStorageKey = "digitalHrEmployerCompanyProfile.demo.v1";
  const settingsStorageKey = "digitalHrEmployerCompanySettings.demo.v1";
  const maxLogoFileSizeBytes = 5 * 1024 * 1024;
  const logoExtensions = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp"
  };
  const acceptedCompanySizes = ["1-10", "11-50", "51-200", "201-500", "501+"];
  const acceptedLanguages = ["en", "ar"];
  const acceptedDateFormats = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"];
  const acceptedTimeZones = [
    "America/Los_Angeles",
    "America/New_York",
    "Asia/Riyadh",
    "Asia/Dubai",
    "Europe/London",
    "UTC"
  ];

  let profileDefaultsPromise;
  let settingsDefaultsPromise;
  let savedLogoUrl = null;
  let stagedLogoUrl = null;
  let logoRemovalStaged = false;

  function createServiceError(message, code) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function fetchDemoData(url, description, validator) {
    return fetch(url)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to load " + description + " demo data (" + response.status + ").");
        }
        return response.json();
      })
      .then(validator);
  }

  function validateProfileData(data) {
    if (!data || data.presentationOnly !== true || !isPlainObject(data.company)) {
      throw new Error("Employer company profile data must be marked presentation-only.");
    }
    const validation = validateCompanyProfile(data.company);
    if (!validation.valid) {
      throw new Error("Employer company profile demo data is incomplete.");
    }
    return data.company;
  }

  function validateSettingsData(data) {
    if (!data || data.presentationOnly !== true || !isPlainObject(data.settings)) {
      throw new Error("Employer company settings must be marked presentation-only.");
    }
    const validation = validateCompanySettings(data.settings);
    if (!validation.valid) {
      throw new Error("Employer company settings demo data is incomplete.");
    }
    return data.settings;
  }

  function loadProfileDefaults() {
    if (!profileDefaultsPromise) {
      profileDefaultsPromise = fetchDemoData(
        employerCompanyProfileMockUrl,
        "Employer company profile",
        validateProfileData
      ).catch((error) => {
        profileDefaultsPromise = undefined;
        throw error;
      });
    }
    return profileDefaultsPromise;
  }

  function loadSettingsDefaults() {
    if (!settingsDefaultsPromise) {
      settingsDefaultsPromise = fetchDemoData(
        employerCompanySettingsMockUrl,
        "Employer company settings",
        validateSettingsData
      ).catch((error) => {
        settingsDefaultsPromise = undefined;
        throw error;
      });
    }
    return settingsDefaultsPromise;
  }

  function readStored(storageKey, fallback, validator, label) {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw createServiceError(label + " demo storage is unavailable.", "storage-unavailable");
    }
    if (raw === null) return clone(fallback);

    let state;
    try {
      state = JSON.parse(raw);
    } catch (error) {
      throw createServiceError(label + " demo storage contains invalid data.", "invalid-storage-data");
    }
    if (!state || state.presentationOnly !== true || !validator(state)) {
      throw createServiceError(label + " demo storage has an invalid structure.", "invalid-storage-data");
    }
    return clone(state);
  }

  function writeStored(storageKey, state, label) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw createServiceError(label + " could not be saved in this browser.", "storage-unavailable");
    }
  }

  function isValidPhone(value) {
    if (!value) return false;
    if (!/^\+?[0-9\s().-]+$/.test(value)) return false;
    const digits = value.replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15;
  }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function isValidWebsite(value) {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch (error) {
      return false;
    }
  }

  function validateCompanyProfile(profile) {
    const value = profile || {};
    const errors = {};
    const requiredFields = [
      "companyName",
      "industry",
      "companySize",
      "yearEstablished",
      "description",
      "officialEmail",
      "phoneNumber",
      "country",
      "city",
      "address"
    ];

    requiredFields.forEach((field) => {
      if (typeof value[field] !== "string" || !value[field].trim()) errors[field] = "required";
    });

    if (value.companySize && !acceptedCompanySizes.includes(value.companySize)) {
      errors.companySize = "invalid";
    }
    if (value.yearEstablished) {
      const year = Number(value.yearEstablished);
      if (!Number.isInteger(year) || year < 1800 || year > new Date().getFullYear()) {
        errors.yearEstablished = "invalid";
      }
    }
    if (value.officialEmail && !isValidEmail(value.officialEmail)) {
      errors.officialEmail = "email";
    }
    if (value.phoneNumber && !isValidPhone(value.phoneNumber)) {
      errors.phoneNumber = "phone";
    }
    if (value.alternativePhoneNumber && !isValidPhone(value.alternativePhoneNumber)) {
      errors.alternativePhoneNumber = "phone";
    }
    if (value.websiteUrl && !isValidWebsite(value.websiteUrl)) {
      errors.websiteUrl = "website";
    }

    const fields = [
      "companyName",
      "industry",
      "companySize",
      "yearEstablished",
      "description",
      "officialEmail",
      "phoneNumber",
      "alternativePhoneNumber",
      "websiteUrl",
      "country",
      "city",
      "address",
      "postalCode"
    ];
    if (fields.some((field) => typeof value[field] !== "string")) {
      errors._structure = "invalid";
    }

    return { valid: Object.keys(errors).length === 0, errors };
  }

  function validateCompanySettings(settings) {
    const value = settings || {};
    const errors = {};
    if (!acceptedLanguages.includes(value.defaultLanguage)) errors.defaultLanguage = "required";
    if (!acceptedTimeZones.includes(value.timeZone)) errors.timeZone = "required";
    if (!acceptedDateFormats.includes(value.dateFormat)) errors.dateFormat = "required";
    if (
      !isPlainObject(value.notifications) ||
      ["newApplications", "leaveRequests", "systemUpdates"].some(
        (key) => typeof value.notifications[key] !== "boolean"
      )
    ) {
      errors.notifications = "invalid";
    }
    return { valid: Object.keys(errors).length === 0, errors };
  }

  function isValidStoredProfile(state) {
    return isPlainObject(state.company) &&
      state.presentationOnly === true &&
      validateCompanyProfile(state.company).valid;
  }

  function isValidStoredSettings(state) {
    return isPlainObject(state.settings) &&
      state.presentationOnly === true &&
      validateCompanySettings(state.settings).valid;
  }

  function revokeObjectUrl(url) {
    if (url && typeof window.URL.revokeObjectURL === "function") {
      window.URL.revokeObjectURL(url);
    }
  }

  function validateLogoFile(file) {
    if (!file || typeof file.name !== "string" || !Number.isFinite(file.size)) {
      return { valid: false, reason: "missing-file" };
    }
    if (file.size <= 0) return { valid: false, reason: "empty-file" };
    if (file.size > maxLogoFileSizeBytes) return { valid: false, reason: "file-too-large" };

    const extension = file.name.split(".").pop().toLowerCase();
    const expectedType = logoExtensions[extension];
    if (!expectedType || (file.type && file.type !== expectedType)) {
      return { valid: false, reason: "unsupported-file" };
    }
    return { valid: true };
  }

  return {
    maxLogoFileSizeBytes,
    validateLogoFile,
    validateCompanyProfile,
    validateCompanySettings,

    async getCompanyProfile() {
      const fallback = { presentationOnly: true, company: await loadProfileDefaults() };
      return readStored(profileStorageKey, fallback, isValidStoredProfile, "Company profile").company;
    },

    async saveCompanyProfile(profile) {
      const validation = validateCompanyProfile(profile);
      if (!validation.valid) {
        throw createServiceError("Employer company profile fields are invalid.", "invalid-profile");
      }
      const state = { presentationOnly: true, company: clone(profile) };
      writeStored(profileStorageKey, state, "Company profile");
      if (stagedLogoUrl) {
        revokeObjectUrl(savedLogoUrl);
        savedLogoUrl = stagedLogoUrl;
        stagedLogoUrl = null;
        logoRemovalStaged = false;
      } else if (logoRemovalStaged) {
        revokeObjectUrl(savedLogoUrl);
        savedLogoUrl = null;
        logoRemovalStaged = false;
      }
      return clone(state.company);
    },

    async getCompanySettings() {
      const fallback = { presentationOnly: true, settings: await loadSettingsDefaults() };
      return readStored(settingsStorageKey, fallback, isValidStoredSettings, "Company settings").settings;
    },

    async saveCompanySettings(settings) {
      const validation = validateCompanySettings(settings);
      if (!validation.valid) {
        throw createServiceError("Employer company settings are invalid.", "invalid-settings");
      }
      const state = { presentationOnly: true, settings: clone(settings) };
      writeStored(settingsStorageKey, state, "Company settings");
      return clone(state.settings);
    },

    stageCompanyLogo(file) {
      const validation = validateLogoFile(file);
      if (!validation.valid) return validation;
      if (typeof window.URL.createObjectURL !== "function") {
        return { valid: false, reason: "preview-unavailable" };
      }
      revokeObjectUrl(stagedLogoUrl);
      stagedLogoUrl = window.URL.createObjectURL(file);
      logoRemovalStaged = false;
      return { valid: true, previewUrl: stagedLogoUrl };
    },

    getCompanyLogoPreview() {
      if (logoRemovalStaged) return null;
      return stagedLogoUrl || savedLogoUrl;
    },

    hasPendingCompanyLogoChanges() {
      return Boolean(stagedLogoUrl) || logoRemovalStaged;
    },

    removeCompanyLogo() {
      revokeObjectUrl(stagedLogoUrl);
      stagedLogoUrl = null;
      logoRemovalStaged = true;
    },

    cancelCompanyLogoChanges() {
      revokeObjectUrl(stagedLogoUrl);
      stagedLogoUrl = null;
      logoRemovalStaged = false;
    }
  };
})();
