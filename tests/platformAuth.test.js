const assert = require("node:assert/strict");
const crypto = require("node:crypto").webcrypto;
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const STORAGE_KEY = "digitalHrPlatformAuth.demo.v1";

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function loadService(storage, initialTime) {
  let now = initialTime || 1000000;
  const events = [];
  const listeners = new Map();
  class DemoDate extends Date {
    static now() {
      return now;
    }
  }
  const window = {
    crypto,
    TextEncoder,
    localStorage: storage,
    CustomEvent: class CustomEvent {
      constructor(type, options) {
        this.type = type;
        this.detail = options && options.detail;
      }
    },
    dispatchEvent(event) {
      events.push(event);
      (listeners.get(event.type) || []).forEach((listener) => listener(event));
    },
    addEventListener(type, listener) {
      const current = listeners.get(type) || [];
      current.push(listener);
      listeners.set(type, current);
    }
  };
  const sandbox = { window, Date: DemoDate, Uint8Array, console };
  vm.runInNewContext(read("services/platformAuthService.js"), sandbox);
  return {
    service: window.HRPlatformAuthService,
    authContext: window.HRAuthContext,
    window,
    events,
    setTime(value) {
      now = value;
    }
  };
}

function createStorage(initial) {
  const values = new Map(initial || []);
  return {
    values,
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    }
  };
}

function loadAccessControl(authContext) {
  const sandbox = { window: { HRAuthContext: authContext }, console };
  vm.runInNewContext(read("services/superAdminAccessControl.js"), sandbox);
  return sandbox.window.HRAccessControl;
}

function loadRoutes() {
  const sandbox = { window: {} };
  vm.runInNewContext(read("config/routes.js"), sandbox);
  return sandbox.window.HRRouteConfig;
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.classList = { toggle() {} };
  }

  append(...children) {
    this.children.push(...children);
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  replaceChildren(...children) {
    this.children = children;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  querySelector() {
    return null;
  }
}

class FakeUiElement {
  constructor(text) {
    this.textContent = text || "";
    this.hidden = false;
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
  }

  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  focus() {}
}

function mountAccountMenu(window) {
  const trigger = new FakeUiElement();
  const panel = new FakeUiElement();
  panel.hidden = true;
  const topName = new FakeUiElement();
  const panelName = new FakeUiElement();
  const topRole = new FakeUiElement();
  const roleBadge = new FakeUiElement();
  const avatar = new FakeUiElement();
  const signInButton = new FakeUiElement();
  const switchButton = new FakeUiElement();
  const signOutButton = new FakeUiElement();
  const elements = {
    "#userMenuButton": trigger,
    "[data-user-menu-panel]": panel,
    "[data-user-avatar]": avatar,
    "[data-user-role-badge]": roleBadge
  };
  const collections = {
    "[data-user-name]": [topName, panelName],
    "[data-user-role]": [topRole, roleBadge],
    "[data-auth-sign-in]": [signInButton],
    "[data-auth-switch]": [switchButton],
    "[data-auth-sign-out]": [signOutButton],
    "[data-auth-switch], [data-auth-sign-out]": [switchButton, signOutButton]
  };
  const rootElement = {
    dataset: {},
    querySelector(selector) {
      return elements[selector] || null;
    },
    querySelectorAll(selector) {
      return collections[selector] || [];
    },
    contains() {
      return false;
    }
  };
  const document = {
    querySelector() {
      return rootElement;
    },
    getElementById() {
      return null;
    },
    listeners: {},
    addEventListener(type, listener) {
      this.listeners[type] = listener;
    }
  };
  const translations = {
    guestUser: "Guest",
    authSignedOutRole: "Not signed in",
    superAdmin: "Super Admin",
    employer: "Employer"
  };

  window.HRLocalization = {
    translate(key) {
      return translations[key] || key;
    }
  };
  vm.runInNewContext(read("components/layout/appShell.js"), {
    window,
    document,
    console
  });
  window.HRAppShell.bindAccountMenu();

  return {
    trigger,
    panel,
    topName,
    panelName,
    topRole,
    roleBadge,
    document,
    signInButton,
    switchButton,
    signOutButton
  };
}

function renderNavigation(config, accessControl) {
  const navigation = new FakeElement("nav");
  const sandbox = {
    document: {
      getElementById() {
        return navigation;
      },
      createElement(tagName) {
        return new FakeElement(tagName);
      }
    },
    window: { HRAccessControl: accessControl }
  };
  vm.runInNewContext(read("components/layout/appShell.js"), sandbox);
  sandbox.window.HRAppShell.renderNavigation(
    config.portals,
    config.publicWebsiteLink,
    config.superAdminRequestsRoute,
    config.employerRoutes,
    config.employeeRoutes,
    config.jobSeekerRoutes,
    config.platformRoutes
  );
  return navigation;
}

function getNavigationIds(config, accessControl) {
  const navigation = renderNavigation(config, accessControl);
  const ids = [];
  function collect(element) {
    if (element.dataset.portalId) ids.push(element.dataset.portalId);
    element.children.forEach(collect);
  }
  collect(navigation);
  return ids;
}

function getPrimaryNavigationLinks(config, accessControl) {
  return renderNavigation(config, accessControl).children.map((item) =>
    item.dataset.portalId ? item : item.children[0]
  );
}

test("demo Super Admin credentials create an authenticated Super Admin session", async () => {
  const storage = createStorage();
  const { service, authContext, events } = loadService(storage);
  const result = await service.signIn("superadmin", "V9!rQ2#kLm7@zP4$xN8", "superAdmin");

  assert.equal(result.ok, true);
  assert.equal(result.user.Username, "superadmin");
  assert.equal(result.user.AccountType, "superAdmin");
  assert.equal(result.user.PlatformRole, "Super Admin");
  assert.equal(result.user.IsActive, true);
  assert.ok(Number.isSafeInteger(authContext.getCurrentUser().PlatformUserID));
  assert.ok(authContext.getCurrentUser().PlatformUserID > 0);
  assert.equal(events.at(-1).type, "hr:authchange");

  const stored = JSON.parse(storage.getItem(STORAGE_KEY));
  const payload = JSON.parse(stored.payload);
  assert.deepEqual(Object.keys(payload).sort(), ["expiresAt", "username", "version"]);
  assert.equal(JSON.stringify(stored).includes("V9!rQ2#kLm7@zP4$xN8"), false);
  assert.equal(JSON.stringify(stored).includes("PlatformRole"), false);
});

test("Super Admin sidebar preserves the required portal order, numbers, and destinations", async () => {
  const config = loadRoutes();
  const { service, authContext } = loadService(createStorage());
  await service.signIn("superadmin", "V9!rQ2#kLm7@zP4$xN8", "superAdmin");

  const reversedConfig = {
    ...config,
    portals: config.portals.slice().reverse()
  };
  const links = getPrimaryNavigationLinks(reversedConfig, loadAccessControl(authContext));
  assert.deepEqual(
    links.map((link) => link.dataset.portalId),
    ["super-admin", "super-admin-companies", "employer", "job-seeker", "employee", "public-website"]
  );
  assert.deepEqual(
    links.map((link) => link.children[0].textContent),
    ["01", "02", "03", "04", "05", "06"]
  );
  assert.deepEqual(
    links.map((link) => link.href),
    [
      "#dashboard",
      "#companies",
      "#employer",
      "#job-seeker",
      "#employee",
      "./index.html"
    ]
  );
  assert.deepEqual(
    reversedConfig.portals.map((portal) => portal.id),
    config.portals.slice().reverse().map((portal) => portal.id)
  );
});

test("successful demo login reveals Super Admin navigation; Employer login hides it", async () => {
  const config = loadRoutes();
  const { service, authContext } = loadService(createStorage());
  const guard = loadAccessControl(authContext);
  const superAdminIds = [
    ...config.portals,
    config.superAdminRequestsRoute,
    ...config.platformRoutes
  ].filter((route) => route && route.access === "super-admin").map((route) => route.id);

  assert.ok(superAdminIds.every((id) =>
    !getNavigationIds(config, guard).includes(id)
  ));

  await service.signIn("superadmin", "V9!rQ2#kLm7@zP4$xN8", "superAdmin");
  const adminNavigationIds = getNavigationIds(config, guard);
  assert.ok(superAdminIds.every((id) => adminNavigationIds.includes(id)));

  service.signOut();
  await service.signIn("employer", "EmployerDemo!2026", "employer");
  const employerNavigationIds = getNavigationIds(config, guard);
  assert.ok(superAdminIds.every((id) => !employerNavigationIds.includes(id)));
  assert.ok(employerNavigationIds.includes("employer"));
});

test("incorrect password and unknown username are rejected", async () => {
  const { service } = loadService(createStorage());
  const incorrectPassword = await service.signIn("superadmin", "incorrect", "superAdmin");
  const oldPassword = await service.signIn("superadmin", "ChangeMe!2026", "superAdmin");
  const unknownUser = await service.signIn("not-a-demo-user", "V9!rQ2#kLm7@zP4$xN8", "superAdmin");
  assert.equal(incorrectPassword.ok, false);
  assert.equal(incorrectPassword.reason, "invalid-credentials");
  assert.equal(oldPassword.ok, false);
  assert.equal(oldPassword.reason, "invalid-credentials");
  assert.equal(unknownUser.ok, false);
  assert.equal(unknownUser.reason, "invalid-credentials");
  assert.equal(service.getCurrentUser(), null);
});

test("Employer demo account cannot access Super Admin routes", async () => {
  const { service, authContext } = loadService(createStorage());
  const login = await service.signIn("employer", "EmployerDemo!2026", "employer");
  const config = loadRoutes();
  const guard = loadAccessControl(authContext);

  assert.equal(login.ok, true);
  assert.equal(login.user.Username, "employer");
  assert.equal(login.user.PlatformRole, "Employer");
  assert.equal(guard.canAccessSuperAdmin(), false);
  assert.equal(guard.canAccessRoute(config.portals.find((route) => route.id === "super-admin")), false);
  assert.equal(guard.canAccessRoute(config.employerRoutes[0]), true);
});

test("the selected account type must match verified credentials and cannot elevate Employer", async () => {
  const { service, authContext } = loadService(createStorage());
  const guard = loadAccessControl(authContext);
  const wrongAdminType = await service.signIn(
    "superadmin",
    "V9!rQ2#kLm7@zP4$xN8",
    "employer"
  );
  assert.equal(wrongAdminType.ok, false);
  assert.equal(wrongAdminType.reason, "account-type-mismatch");

  const employerSelectedAsAdmin = await service.signIn(
    "employer",
    "EmployerDemo!2026",
    "superAdmin"
  );
  assert.equal(employerSelectedAsAdmin.ok, false);
  assert.equal(employerSelectedAsAdmin.reason, "account-type-mismatch");
  assert.equal(authContext.getCurrentUser(), null);
  assert.equal(guard.canAccessSuperAdmin(), false);

  const employerLogin = await service.signIn(
    "employer",
    "EmployerDemo!2026",
    "employer"
  );
  assert.equal(employerLogin.ok, true);
  assert.equal(employerLogin.user.PlatformRole, "Employer");
  assert.equal(employerLogin.user.AccountType, "employer");
  assert.equal(guard.canAccessSuperAdmin(), false);
});

test("Employee and Job Seeker types stay visible but unavailable for platform demo login", async () => {
  const { service, authContext } = loadService(createStorage());
  for (const accountType of ["employee", "jobSeeker"]) {
    const result = await service.signIn("employer", "EmployerDemo!2026", accountType);
    assert.equal(result.ok, false);
    assert.equal(result.reason, "account-type-unavailable");
  }
  const missingType = await service.signIn("superadmin", "V9!rQ2#kLm7@zP4$xN8");
  assert.equal(missingType.ok, false);
  assert.equal(missingType.reason, "account-type-required");
  assert.equal(authContext.getCurrentUser(), null);
});

test("account dropdown badge follows authenticated identity across switch and sign out", async () => {
  const { service, window } = loadService(createStorage());
  const menu = mountAccountMenu(window);

  menu.trigger.listeners.click();
  assert.equal(menu.panel.hidden, false);
  assert.equal(menu.trigger.attributes["aria-expanded"], "true");
  menu.document.listeners.keydown({
    key: "Escape",
    preventDefault() {}
  });
  assert.equal(menu.panel.hidden, true);
  assert.equal(menu.trigger.attributes["aria-expanded"], "false");
  menu.trigger.listeners.click();
  menu.document.listeners.click({ target: {} });
  assert.equal(menu.panel.hidden, true);
  assert.equal(menu.trigger.attributes["aria-expanded"], "false");

  assert.equal(menu.topName.textContent, "Guest");
  assert.equal(menu.panelName.textContent, "Guest");
  assert.equal(menu.topRole.textContent, "Not signed in");
  assert.equal(menu.roleBadge.hidden, true);

  await service.signIn("superadmin", "V9!rQ2#kLm7@zP4$xN8", "superAdmin");
  assert.equal(menu.topName.textContent, "superadmin");
  assert.equal(menu.panelName.textContent, "superadmin");
  assert.equal(menu.roleBadge.textContent, "Super Admin");
  assert.equal(menu.roleBadge.hidden, false);

  menu.switchButton.listeners.click();
  await service.signIn("employer", "EmployerDemo!2026", "employer");
  assert.equal(menu.panelName.textContent, "employer");
  assert.equal(menu.roleBadge.textContent, "Employer");
  assert.equal(menu.roleBadge.hidden, false);

  menu.signOutButton.listeners.click();
  assert.equal(menu.topName.textContent, "Guest");
  assert.equal(menu.panelName.textContent, "Guest");
  assert.equal(menu.topRole.textContent, "Not signed in");
  assert.equal(menu.roleBadge.hidden, true);
});

test("Super Admin session survives a new service instance after refresh", async () => {
  const storage = createStorage();
  const firstLoad = loadService(storage, 5000);
  await firstLoad.service.signIn("superadmin", "V9!rQ2#kLm7@zP4$xN8", "superAdmin");

  const refreshed = loadService(storage, 6000);
  assert.equal(refreshed.authContext.getCurrentUser(), null);
  const user = await refreshed.service.initialize();
  assert.equal(user.Username, "superadmin");
  assert.equal(loadAccessControl(refreshed.authContext).canAccessSuperAdmin(), true);
});

test("logout clears the stored session and immediately removes guarded access", async () => {
  const storage = createStorage();
  const { service, authContext, events } = loadService(storage);
  await service.signIn("superadmin", "V9!rQ2#kLm7@zP4$xN8", "superAdmin");
  const guard = loadAccessControl(authContext);
  assert.equal(guard.canAccessSuperAdmin(), true);

  service.signOut();
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(authContext.getCurrentUser(), null);
  assert.equal(guard.canAccessSuperAdmin(), false);
  assert.equal(events.at(-1).detail.user, null);
});

test("corrupt, edited, and expired sessions are denied", async () => {
  const corruptStorage = createStorage([[STORAGE_KEY, "{not-json"]]);
  const corruptService = loadService(corruptStorage);
  assert.equal(await corruptService.service.initialize(), null);
  assert.equal(corruptService.authContext.getCurrentUser(), null);
  assert.equal(corruptStorage.getItem(STORAGE_KEY), null);

  const editedStorage = createStorage();
  const original = loadService(editedStorage);
  await original.service.signIn("employer", "EmployerDemo!2026", "employer");
  const edited = JSON.parse(editedStorage.getItem(STORAGE_KEY));
  const editedPayload = JSON.parse(edited.payload);
  editedPayload.username = "superadmin";
  editedPayload.PlatformRole = "Super Admin";
  edited.payload = JSON.stringify(editedPayload);
  editedStorage.setItem(STORAGE_KEY, JSON.stringify(edited));
  const editedService = loadService(editedStorage);
  assert.equal(await editedService.service.initialize(), null);

  const expiredStorage = createStorage();
  const expiring = loadService(expiredStorage, 1000);
  await expiring.service.signIn("superadmin", "V9!rQ2#kLm7@zP4$xN8", "superAdmin");
  expiring.setTime(1000 + (8 * 60 * 60 * 1000));
  assert.equal(expiring.authContext.getCurrentUser(), null);
  assert.equal(expiredStorage.getItem(STORAGE_KEY), null);
  assert.equal(loadAccessControl(expiring.authContext).canAccessSuperAdmin(), false);
});

test("dashboard includes sign-in and accessible account dropdown controls", () => {
  const html = read("dashboard.html");
  assert.match(html, /data-user-menu/);
  assert.match(html, /aria-controls="userMenuPanel"/);
  assert.match(html, /data-auth-sign-in/);
  assert.match(html, /data-auth-switch/);
  assert.match(html, /data-auth-sign-out/);
  assert.match(html, /id="platformLoginDialog"/);
  assert.match(html, /name="accountType"[^>]*required/);
  for (const accountType of ["superAdmin", "employer", "employee", "jobSeeker"]) {
    assert.match(html, new RegExp(`<option value="${accountType}"`));
  }
  assert.match(html, /data-user-role-badge/);
  assert.match(html, /data-auth-password-toggle/);
  assert.match(html, /data-auth-close/);
  assert.match(read("components/layout/appShell.js"), /event\.key === "Escape"/);
  assert.match(read("components/layout/appShell.js"), /!root\.contains\(event\.target\)/);
});

test("user account chevron is decorative and follows the accessible menu state", () => {
  const html = read("dashboard.html");
  const styles = read("assets/css/main.css");
  const icon = html.match(/<span class="user-menu__chevron" aria-hidden="true">([\s\S]*?)<\/span>/);

  assert.ok(icon);
  assert.match(icon[1], /<svg\b[^>]*focusable="false"/);
  assert.match(icon[1], /<path\b/);
  assert.doesNotMatch(icon[1], /⌄/);
  assert.match(styles, /\.user-menu\[aria-expanded="true"\]\s+\.user-menu__chevron\s*\{[^}]*transform:\s*rotate\(180deg\)/s);
  assert.match(styles, /\.user-menu__chevron\s*\{[^}]*transition:\s*color 180ms ease,\s*transform 180ms ease/s);
  assert.match(styles, /\.user-menu:hover \.user-menu__chevron/);
  assert.doesNotMatch(styles, /\.user-menu__copy,\s*\.user-menu__chevron\s*\{\s*display:\s*none;/);
});

test("login labels and errors are present in Arabic and English", () => {
  for (const language of ["en", "ar"]) {
    const sandbox = { window: { HRMessages: {} } };
    vm.runInNewContext(read(`i18n/${language}/messages.js`), sandbox);
    const messages = sandbox.window.HRMessages[language];
    [
      "authLoginTitle",
      "authUsernameLabel",
      "authPasswordLabel",
      "authAccountTypeLabel",
      "authAccountTypePlaceholder",
      "authAccountTypeEmployer",
      "authAccountTypeEmployee",
      "authAccountTypeMismatch",
      "authAccountTypeUnavailable",
      "authSignIn",
      "authInvalidCredentials",
      "authContinueAsGuest"
    ].forEach((key) => assert.ok(messages[key], `${language} is missing ${key}`));
  }
});

test("sidebar text is localized after rerender and has high-contrast interaction states", () => {
  const router = read("assets/js/router.js");
  const styles = read("assets/css/main.css");
  assert.match(router, /HRLocalization\.apply\(window\.HRLocalization\.getLanguage\(\), false\)/);
  assert.match(styles, /\.nav-item\s*\{[^}]*color:\s*rgba\(255,\s*255,\s*255,\s*0\.9\)/s);
  assert.match(styles, /\.nav-item:hover,\s*\.nav-item:focus-visible\s*\{[^}]*color:\s*var\(--white\)/s);
  assert.match(styles, /\.nav-item--active\s*\{[^}]*color:\s*var\(--white\)/s);
});
