(function () {
  const STORAGE_KEY = "digitalHrPlatformAuth.demo.v1";
  const SESSION_VERSION = 1;
  const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
  const SESSION_SIGNING_KEY = "digital-hr-frontend-demo-session-only-v1";
  const demoAccounts = Object.freeze({
    superadmin: Object.freeze({
      username: "superadmin",
      password: "V9!rQ2#kLm7@zP4$xN8",
      accountType: "superAdmin",
      PlatformRole: "Super Admin",
      roleKey: "superAdmin",
      IsActive: true,
      IsLocked: false
    }),
    employer: Object.freeze({
      username: "employer",
      password: "EmployerDemo!2026",
      accountType: "employer",
      PlatformRole: "Employer",
      roleKey: "employer",
      IsActive: true,
      IsLocked: false
    })
  });
  let currentUser = null;
  let currentSessionExpiresAt = null;

  function createError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function getCrypto() {
    if (!window.crypto || !window.crypto.subtle || typeof window.TextEncoder !== "function") {
      throw createError("crypto-unavailable", "Secure browser cryptography is unavailable for the demo session.");
    }
    return window.crypto;
  }

  async function signPayload(payload) {
    const crypto = getCrypto();
    const key = await crypto.subtle.importKey(
      "raw",
      new window.TextEncoder().encode(SESSION_SIGNING_KEY),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      new window.TextEncoder().encode(payload)
    );
    return Array.from(new Uint8Array(signature), (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");
  }

  function equalSignature(left, right) {
    if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) {
      return false;
    }
    let difference = 0;
    for (let index = 0; index < left.length; index += 1) {
      difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
    }
    return difference === 0;
  }

  function readStoredSession() {
    let raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      throw createError("storage-unavailable", "Demo sign-in storage is unavailable in this browser.");
    }
    if (raw === null) return null;

    try {
      const session = JSON.parse(raw);
      if (
        !session
        || typeof session !== "object"
        || Array.isArray(session)
        || typeof session.payload !== "string"
        || typeof session.signature !== "string"
      ) {
        return null;
      }
      return session;
    } catch (error) {
      return null;
    }
  }

  function clearStoredSession() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      throw createError("storage-unavailable", "The demo session could not be cleared from this browser.");
    }
  }

  function writeStoredSession(session) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch (error) {
      throw createError("storage-unavailable", "The demo session could not be saved in this browser.");
    }
  }

  function createAuthenticatedUser(account, signature) {
    const platformUserId = account.PlatformRole === "Super Admin"
      ? Number.parseInt(signature.slice(0, 12), 16) || 1
      : undefined;
    return Object.freeze({
      isAuthenticated: true,
      PlatformUserID: platformUserId,
      Username: account.username,
      AccountType: account.accountType,
      PlatformRole: account.PlatformRole,
      roleKey: account.roleKey,
      IsActive: account.IsActive,
      IsLocked: account.IsLocked
    });
  }

  function notifyAuthChange() {
    window.dispatchEvent(new window.CustomEvent("hr:authchange", {
      detail: { user: currentUser }
    }));
  }

  async function initialize() {
    currentUser = null;
    currentSessionExpiresAt = null;
    const stored = readStoredSession();
    if (!stored) {
      clearStoredSession();
      return null;
    }

    try {
      const expectedSignature = await signPayload(stored.payload);
      if (!equalSignature(stored.signature, expectedSignature)) {
        clearStoredSession();
        return null;
      }

      const session = JSON.parse(stored.payload);
      const account = session && demoAccounts[session.username];
      if (
        !session
        || session.version !== SESSION_VERSION
        || !Number.isSafeInteger(session.expiresAt)
        || session.expiresAt <= Date.now()
        || !account
        || account.IsActive !== true
        || account.IsLocked !== false
      ) {
        clearStoredSession();
        return null;
      }

      currentUser = createAuthenticatedUser(account, stored.signature);
      currentSessionExpiresAt = session.expiresAt;
      return currentUser;
    } catch (error) {
      currentUser = null;
      currentSessionExpiresAt = null;
      clearStoredSession();
      if (error.code === "crypto-unavailable") throw error;
      console.error("Could not validate the stored demo session.", error);
      return null;
    }
  }

  async function signIn(username, password, accountType) {
    const normalizedUsername = String(username || "").trim().toLowerCase();
    const selectedAccountType = String(accountType || "");
    if (!selectedAccountType) {
      return { ok: false, reason: "account-type-required" };
    }
    if (!["superAdmin", "employer"].includes(selectedAccountType)) {
      return { ok: false, reason: "account-type-unavailable" };
    }

    const account = demoAccounts[normalizedUsername];
    if (
      !account
      || account.IsActive !== true
      || account.IsLocked !== false
      || typeof password !== "string"
      || password !== account.password
    ) {
      return { ok: false, reason: "invalid-credentials" };
    }
    if (account.accountType !== selectedAccountType) {
      return { ok: false, reason: "account-type-mismatch" };
    }

    const session = {
      version: SESSION_VERSION,
      username: account.username,
      expiresAt: Date.now() + SESSION_DURATION_MS
    };
    const payload = JSON.stringify(session);
    const signature = await signPayload(payload);
    writeStoredSession({ payload, signature });
    currentUser = createAuthenticatedUser(account, signature);
    currentSessionExpiresAt = session.expiresAt;
    notifyAuthChange();
    return { ok: true, user: currentUser };
  }

  function signOut() {
    currentUser = null;
    currentSessionExpiresAt = null;
    try {
      clearStoredSession();
    } finally {
      notifyAuthChange();
    }
  }

  const service = {
    initialize,
    signIn,
    signOut,
    getCurrentUser() {
      if (currentUser && currentSessionExpiresAt <= Date.now()) {
        signOut();
      }
      return currentUser;
    },
    isAuthenticated() {
      return Boolean(this.getCurrentUser());
    }
  };

  window.HRPlatformAuthService = service;
  window.HRAuthContext = Object.freeze({
    getCurrentUser: service.getCurrentUser,
    isAuthenticated: service.isAuthenticated
  });
})();
