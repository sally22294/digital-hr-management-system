(function () {
  const REQUIRED_PLATFORM_ROLE = "Super Admin";

  function isVerifiedSuperAdmin(user) {
    return Boolean(
      user
      && user.isAuthenticated === true
      && Number.isSafeInteger(user.PlatformUserID)
      && user.PlatformUserID > 0
      && user.IsActive === true
      && user.IsLocked === false
      && user.PlatformRole === REQUIRED_PLATFORM_ROLE
    );
  }

  function getCurrentUser() {
    const authContext = window.HRAuthContext;
    if (!authContext || typeof authContext.getCurrentUser !== "function") return null;

    try {
      return authContext.getCurrentUser();
    } catch (error) {
      console.error("Could not verify the current user for Super Admin access.", error);
      return null;
    }
  }

  function canAccessSuperAdmin() {
    return isVerifiedSuperAdmin(getCurrentUser());
  }

  function canAccessRoute(route) {
    if (!route) return false;
    return route.access !== "super-admin" || canAccessSuperAdmin();
  }

  window.HRAccessControl = {
    canAccessSuperAdmin,
    canAccessRoute
  };
})();
