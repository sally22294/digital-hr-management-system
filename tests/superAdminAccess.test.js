const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function loadRouteConfig() {
  const sandbox = { window: {} };
  vm.runInNewContext(read("config/routes.js"), sandbox);
  return sandbox.window.HRRouteConfig;
}

function loadAccessControl(authContext) {
  const sandbox = {
    console: { error() {} },
    window: { HRAuthContext: authContext }
  };
  vm.runInNewContext(read("services/superAdminAccessControl.js"), sandbox);
  return sandbox.window.HRAccessControl;
}

function getSuperAdminRoutes(config) {
  return [
    ...config.portals,
    config.superAdminRequestsRoute,
    ...config.platformRoutes
  ].filter((route) => route && route.access === "super-admin");
}

function authenticatedUser(platformRole, overrides) {
  return Object.assign({
    isAuthenticated: true,
    PlatformUserID: 1,
    PlatformRole: platformRole,
    IsActive: true,
    IsLocked: false
  }, overrides);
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
    return new FakeElement("div");
  }
}

function createNavigation(config, accessControl) {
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

function findPortalIds(element) {
  return [
    element.dataset.portalId,
    ...element.children.flatMap(findPortalIds)
  ].filter(Boolean);
}

function runDirectRoute(hash, authContext) {
  const config = loadRouteConfig();
  const main = new FakeElement("main");
  main.querySelector = () => new FakeElement("div");
  const template = { content: { cloneNode: () => new FakeElement("template-content") } };
  const document = {
    title: "",
    getElementById(id) {
      if (id === "mainContent") return main;
      return id.endsWith("Template") ? template : null;
    },
    createElement(tagName) {
      return new FakeElement(tagName);
    }
  };
  const window = {
    HRRouteConfig: config,
    HRAccessControl: loadAccessControl(authContext),
    HRAppShell: {
      renderNavigation() {},
      bindNavigation() {},
      setActivePortal() {},
      setPageTitle() {}
    },
    HRLocalization: {
      translate(key) { return key; },
      apply() {},
      getLanguage() { return "en"; }
    },
    HRBreadcrumbs: { create: () => new FakeElement("nav") },
    HRPageHeader: { create: () => new FakeElement("header") },
    HRSuperAdminDashboard: { mount() {} },
    HRSuperAdminCompanies: { mount() {} },
    HRSuperAdminRequests: { mount() {} },
    HRDatabaseModule: { mount() {} },
    location: { hash, pathname: "/dashboard.html", search: "" },
    history: { replaceState() {} },
    addEventListener() {},
    dispatchEvent() {},
    scrollTo() {}
  };
  const sandbox = {
    document,
    window,
    CustomEvent: class CustomEvent {}
  };
  vm.runInNewContext(read("assets/js/router.js"), sandbox);
  window.HRRouter.start();
  return { router: window.HRRouter, main };
}

test("only an active, authenticated PlatformUsers Super Admin role is accepted", () => {
  const valid = authenticatedUser("Super Admin");
  assert.equal(loadAccessControl({ getCurrentUser: () => valid }).canAccessSuperAdmin(), true);

  for (const role of ["Employer", "Employee", "Job Seeker", ""]) {
    assert.equal(
      loadAccessControl({ getCurrentUser: () => authenticatedUser(role) }).canAccessSuperAdmin(),
      false,
      `${role || "empty"} role must be denied`
    );
  }

  for (const user of [
    authenticatedUser("Super Admin", { isAuthenticated: false }),
    authenticatedUser("Super Admin", { IsActive: false }),
    authenticatedUser("Super Admin", { IsLocked: true }),
    authenticatedUser("Super Admin", { PlatformUserID: 0 }),
    authenticatedUser("Super Admin", { PlatformRole: undefined })
  ]) {
    assert.equal(loadAccessControl({ getCurrentUser: () => user }).canAccessSuperAdmin(), false);
  }

  assert.equal(loadAccessControl(undefined).canAccessSuperAdmin(), false);
  assert.equal(
    loadAccessControl({ getCurrentUser() { throw new Error("unavailable"); } }).canAccessSuperAdmin(),
    false
  );
});

test("all configured Super Admin routes require the Super Admin role", () => {
  const config = loadRouteConfig();
  const routes = getSuperAdminRoutes(config);
  assert.equal(routes.length, 8);

  const accessControl = loadAccessControl({
    getCurrentUser: () => authenticatedUser("Super Admin")
  });
  const deniedAccess = loadAccessControl({
    getCurrentUser: () => authenticatedUser("Employer")
  });

  for (const route of routes) {
    assert.equal(accessControl.canAccessRoute(route), true, `${route.hash} should allow Super Admin`);
    assert.equal(deniedAccess.canAccessRoute(route), false, `${route.hash} should deny Employer`);
  }
});

test("direct hashes render an access-denied state for unauthenticated and ordinary users", () => {
  const config = loadRouteConfig();
  const routes = getSuperAdminRoutes(config);
  const ordinaryUsers = [
    undefined,
    authenticatedUser("Employer"),
    authenticatedUser("Employee"),
    authenticatedUser("Job Seeker")
  ];

  for (const route of routes) {
    for (const user of ordinaryUsers) {
      const authContext = user ? { getCurrentUser: () => user } : undefined;
      const { router, main } = runDirectRoute(route.hash, authContext);
      assert.equal(router.getCurrentRoute(), null, `${route.hash} must not become the active route`);
      assert.equal(main.children[0].dataset.accessDenied, "", `${route.hash} must render denial state`);
    }
  }
});

test("a verified Super Admin can open every Super Admin page by direct hash", () => {
  const config = loadRouteConfig();
  const authContext = { getCurrentUser: () => authenticatedUser("Super Admin") };

  for (const route of getSuperAdminRoutes(config)) {
    const { router, main } = runDirectRoute(route.hash, authContext);
    assert.equal(router.getCurrentRoute().id, route.id, `${route.hash} should render`);
    assert.equal(main.children[0].dataset.accessDenied, undefined);
  }
});

test("Super Admin navigation is visible only to a verified Super Admin", () => {
  const config = loadRouteConfig();
  const protectedRoutes = getSuperAdminRoutes(config);
  const allowedNavigation = createNavigation(
    config,
    loadAccessControl({ getCurrentUser: () => authenticatedUser("Super Admin") })
  );
  const allowedIds = findPortalIds(allowedNavigation);

  for (const route of protectedRoutes) {
    assert.ok(allowedIds.includes(route.id), `${route.id} should be visible to Super Admin`);
  }

  for (const user of [
    undefined,
    authenticatedUser("Employer"),
    authenticatedUser("Employee"),
    authenticatedUser("Job Seeker")
  ]) {
    const authContext = user ? { getCurrentUser: () => user } : undefined;
    const deniedIds = findPortalIds(createNavigation(config, loadAccessControl(authContext)));
    for (const route of protectedRoutes) {
      assert.ok(!deniedIds.includes(route.id), `${route.id} should be hidden`);
    }
    assert.ok(deniedIds.includes("employer"));
    assert.ok(deniedIds.includes("employee"));
    assert.ok(deniedIds.includes("job-seeker"));
  }
});
