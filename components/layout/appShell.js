window.HRAppShell = {
  renderNavigation(primaryPortals, publicWebsiteLink, superAdminRequestsRoute, employerRoutes, employeeRoutes, jobSeekerRoutes, platformRoutes) {
    const navigation = document.getElementById("portalNavigation");
    const label = navigation && navigation.querySelector(".sidebar__label");

    if (!navigation) return;

    function canShowRoute(route) {
      if (!route || route.access !== "super-admin") return true;
      return Boolean(
        window.HRAccessControl
        && window.HRAccessControl.canAccessRoute(route)
      );
    }

    const childRoutesByParent = new Map();
    [superAdminRequestsRoute]
      .concat(platformRoutes || [])
      .concat(employerRoutes || [], employeeRoutes || [], jobSeekerRoutes || [])
      .filter((route) => route && route.parentId && canShowRoute(route))
      .forEach((route) => {
        const routes = childRoutesByParent.get(route.parentId) || [];
        routes.push(route);
        childRoutesByParent.set(route.parentId, routes);
      });

    function createChildLink(route) {
      const routeLink = document.createElement("a");
      const routeMarker = document.createElement("span");
      const routeText = document.createElement("span");

      routeLink.className = "nav-item nav-item--secondary";
      routeLink.href = route.hash;
      routeLink.dataset.portalId = route.id;
      routeLink.dataset.portalParentId = route.parentId;
      routeLink.setAttribute("data-portal-link", "");

      routeMarker.className = "nav-item__secondary-marker";
      routeMarker.setAttribute("aria-hidden", "true");
      routeMarker.textContent = route.marker || "•";

      routeText.dataset.i18n = route.navigationKey;
      routeLink.append(routeMarker, routeText);
      return routeLink;
    }

    navigation.replaceChildren();
    if (label) navigation.appendChild(label);

    const portalDisplayOrder = [
      "super-admin",
      "super-admin-companies",
      "employer",
      "job-seeker",
      "employee"
    ];
    const orderedPortals = (primaryPortals || []).filter(Boolean).slice().sort((left, right) => {
      const leftOrder = portalDisplayOrder.indexOf(left.id);
      const rightOrder = portalDisplayOrder.indexOf(right.id);
      if (leftOrder < 0 && rightOrder < 0) return 0;
      if (leftOrder < 0) return 1;
      if (rightOrder < 0) return -1;
      return leftOrder - rightOrder;
    });

    orderedPortals.filter(canShowRoute).forEach((portal) => {
      const link = document.createElement("a");
      const number = document.createElement("span");
      const text = document.createElement("span");
      const childRoutes = childRoutesByParent.get(portal.id) || [];

      link.className = "nav-item";
      link.href = portal.hash;
      link.dataset.portalId = portal.id;
      link.setAttribute("data-portal-link", "");

      number.className = "nav-item__number-badge";
      number.setAttribute("aria-hidden", "true");
      number.textContent = portal.id === "employee" ? "05" : portal.number;

      text.dataset.i18n = portal.navigationKey;
      link.append(number, text);

      if (childRoutes.length) {
        const group = document.createElement("div");
        const toggle = document.createElement("button");
        const chevron = document.createElement("span");
        const flyout = document.createElement("div");
        const submenuId = `sidebar-submenu-${portal.id}`;

        group.className = "sidebar__nav-group";
        group.dataset.navigationGroup = portal.id;

        toggle.className = "sidebar__submenu-toggle";
        toggle.type = "button";
        toggle.dataset.navigationToggle = "";
        toggle.setAttribute("aria-expanded", "false");
        toggle.dataset.i18nAriaLabel = "sidebarSubmenuToggleLabel";
        toggle.setAttribute("aria-controls", submenuId);

        chevron.className = "sidebar__submenu-chevron";
        chevron.setAttribute("aria-hidden", "true");
        chevron.textContent = "›";
        toggle.appendChild(chevron);

        flyout.className = "sidebar__flyout";
        flyout.id = submenuId;
        flyout.setAttribute("role", "group");
        link.id = `${submenuId}-label`;
        flyout.setAttribute("aria-labelledby", link.id);
        childRoutes.forEach((route) => flyout.appendChild(createChildLink(route)));

        group.append(link, toggle, flyout);
        navigation.appendChild(group);
      } else {
        navigation.appendChild(link);
      }
    });

    if (publicWebsiteLink) {
      const link = document.createElement("a");
      const number = document.createElement("span");
      const text = document.createElement("span");

      link.className = "nav-item";
      link.href = publicWebsiteLink.href;
      link.dataset.portalId = publicWebsiteLink.id;
      link.setAttribute("data-portal-link", "");

      number.className = "nav-item__number-badge";
      number.setAttribute("aria-hidden", "true");
      number.textContent = publicWebsiteLink.number;

      text.dataset.i18n = publicWebsiteLink.navigationKey;
      link.append(number, text);
      navigation.appendChild(link);
    }
  },

  bindAccountMenu() {
    const root = document.querySelector("[data-user-menu]");
    if (!root || root.dataset.authUiBound === "true") return;
    root.dataset.authUiBound = "true";

    const trigger = root.querySelector("#userMenuButton");
    const panel = root.querySelector("[data-user-menu-panel]");
    const dialog = document.getElementById("platformLoginDialog");
    const form = document.getElementById("platformLoginForm");
    const status = dialog && dialog.querySelector("[data-auth-status]");
    const submit = dialog && dialog.querySelector("[data-auth-submit]");
    const password = form && form.elements.password;
    const passwordToggle = dialog && dialog.querySelector("[data-auth-password-toggle]");
    const roleBadge = root.querySelector("[data-user-role-badge]");

    function translate(key, fallback) {
      return window.HRLocalization
        ? window.HRLocalization.translate(key)
        : fallback;
    }

    function renderIdentity() {
      const user = window.HRPlatformAuthService
        ? window.HRPlatformAuthService.getCurrentUser()
        : null;
      const username = user ? user.Username : translate("guestUser", "Guest");
      const role = user
        ? translate(user.roleKey || "", user.PlatformRole)
        : translate("authSignedOutRole", "Not signed in");
      root.querySelectorAll("[data-user-name]").forEach((element) => {
        element.textContent = username;
      });
      root.querySelectorAll("[data-user-role]").forEach((element) => {
        element.textContent = role;
      });
      if (roleBadge) roleBadge.hidden = !user;
      const avatar = root.querySelector("[data-user-avatar]");
      if (avatar) avatar.textContent = Array.from(username.trim())[0] || "?";

      root.querySelectorAll("[data-auth-sign-in]").forEach((button) => {
        button.hidden = Boolean(user);
      });
      root.querySelectorAll("[data-auth-switch], [data-auth-sign-out]").forEach((button) => {
        button.hidden = !user;
      });
    }

    function setMenuOpen(isOpen, restoreFocus) {
      panel.hidden = !isOpen;
      trigger.setAttribute("aria-expanded", String(isOpen));
      if (restoreFocus && !isOpen) trigger.focus();
    }

    function updateAccountTypeNotice() {
      if (!status || !form) return;
      if (!["employee", "jobSeeker"].includes(form.elements.accountType.value)) return;
      status.dataset.state = "notice";
      status.textContent = translate("authAccountTypeUnavailable", "authAccountTypeUnavailable");
    }

    function openLoginDialog() {
      if (dialog && !dialog.open) dialog.showModal();
      setMenuOpen(false, false);
      const username = form && form.elements.username;
      if (username) username.focus();
    }

    function clearLoginStatus() {
      if (status) {
        status.textContent = "";
        delete status.dataset.state;
      }
      if (!form) return;
      const accountTypeError = form.querySelector("[data-auth-account-type-error]");
      form.elements.accountType.removeAttribute("aria-invalid");
      if (accountTypeError) {
        accountTypeError.textContent = "";
        accountTypeError.hidden = true;
      }
      [form.elements.username, form.elements.password].forEach((control) => {
        const error = form.querySelector(
          control.name === "username" ? "[data-auth-username-error]" : "[data-auth-password-error]"
        );
        control.removeAttribute("aria-invalid");
        if (error) {
          error.textContent = "";
          error.hidden = true;
        }
      });
      updateAccountTypeNotice();
    }

    renderIdentity();
    trigger.addEventListener("click", () => {
      setMenuOpen(panel.hidden, false);
    });

    root.querySelectorAll("[data-auth-sign-in]").forEach((button) => {
      button.addEventListener("click", openLoginDialog);
    });
    root.querySelectorAll("[data-auth-switch]").forEach((button) => {
      button.addEventListener("click", () => {
        try {
          window.HRPlatformAuthService.signOut();
          openLoginDialog();
        } catch (error) {
          console.error("Could not switch the demo account.", error);
        }
      });
    });
    root.querySelectorAll("[data-auth-sign-out]").forEach((button) => {
      button.addEventListener("click", () => {
        try {
          window.HRPlatformAuthService.signOut();
          setMenuOpen(false, true);
        } catch (error) {
          console.error("Could not sign out of the demo account.", error);
          renderIdentity();
        }
      });
    });

    document.addEventListener("click", (event) => {
      if (!root.contains(event.target) && !panel.hidden) setMenuOpen(false, false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !panel.hidden) {
        event.preventDefault();
        setMenuOpen(false, true);
      }
    });
    window.addEventListener("hr:authchange", renderIdentity);
    window.addEventListener("hr:languagechange", renderIdentity);

    if (dialog) {
      dialog.querySelectorAll("[data-auth-close]").forEach((button) => {
        button.addEventListener("click", () => dialog.close());
      });
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener("close", clearLoginStatus);
    }

    if (passwordToggle && password) {
      passwordToggle.addEventListener("click", () => {
        const isVisible = password.type === "text";
        password.type = isVisible ? "password" : "text";
        passwordToggle.setAttribute("aria-pressed", String(!isVisible));
        passwordToggle.dataset.i18n = isVisible ? "authShowPassword" : "authHidePassword";
        passwordToggle.dataset.i18nAriaLabel = isVisible ? "authShowPassword" : "authHidePassword";
        passwordToggle.textContent = translate(passwordToggle.dataset.i18n, isVisible ? "Show" : "Hide");
        passwordToggle.setAttribute("aria-label", passwordToggle.textContent);
      });
    }

    if (form) {
      form.addEventListener("input", clearLoginStatus);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        clearLoginStatus();
        const username = form.elements.username.value.trim();
        const passwordValue = form.elements.password.value;
        const accountType = form.elements.accountType.value;
        let isValid = true;

        if (!accountType) {
          form.elements.accountType.setAttribute("aria-invalid", "true");
          const error = form.querySelector("[data-auth-account-type-error]");
          if (error) {
            error.textContent = translate("authAccountTypeRequired", "authAccountTypeRequired");
            error.hidden = false;
          }
          isValid = false;
        }

        [
          [form.elements.username, "authUsernameRequired"],
          [form.elements.password, "authPasswordRequired"]
        ].forEach(([control, messageKey]) => {
          if (control.value.trim()) return;
          control.setAttribute("aria-invalid", "true");
          const error = control.parentElement.parentElement.querySelector(
            control.name === "username" ? "[data-auth-username-error]" : "[data-auth-password-error]"
          );
          if (error) {
            error.textContent = translate(messageKey, messageKey);
            error.hidden = false;
          }
          isValid = false;
        });
        if (!isValid) return;

        if (submit) {
          submit.disabled = true;
          submit.textContent = translate("authSigningIn", "Checking demo account...");
        }
        if (status) {
          status.dataset.state = "loading";
          status.textContent = translate("authSigningIn", "Checking demo account...");
        }

        try {
          const result = await window.HRPlatformAuthService.signIn(
            username,
            passwordValue,
            accountType
          );
          if (!result.ok) {
            if (status) {
              status.dataset.state = "error";
              const messageKey = result.reason === "account-type-mismatch"
                ? "authAccountTypeMismatch"
                : result.reason === "account-type-unavailable"
                  ? "authAccountTypeUnavailable"
                  : "authInvalidCredentials";
              status.textContent = translate(messageKey, messageKey);
            }
            return;
          }
          form.reset();
          dialog.close();
          trigger.focus();
        } catch (error) {
          console.error("Demo sign-in could not be completed.", error);
          if (status) {
            status.dataset.state = "error";
            status.textContent = translate(
              "authSignInUnavailable",
              "Demo sign-in is unavailable in this browser."
            );
          }
        } finally {
          if (submit) {
            submit.disabled = false;
            submit.textContent = translate("authSignIn", "Sign in");
          }
        }
      });
      form.addEventListener("change", clearLoginStatus);
    }

    if (!window.HRPlatformAuthService || !window.HRPlatformAuthService.getCurrentUser()) {
      openLoginDialog();
    }
  },

  setActivePortal(portalId, parentId) {
    document.querySelectorAll("[data-portal-link]").forEach((link) => {
      const isActive = link.dataset.portalId === portalId;
      const isParentActive = Boolean(parentId) && link.dataset.portalId === parentId;
      link.classList.toggle("nav-item--active", isActive || isParentActive);

      if (isActive) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  },

  setPageTitle(titleKey) {
    const title = document.querySelector(".topbar__title");
    if (title) title.dataset.i18n = titleKey;
  },

  setSidebarOpen(isOpen) {
    const shell = document.getElementById("appShell");
    const menuButton = document.getElementById("menuButton");

    if (!shell) return;

    shell.classList.toggle("app-shell--sidebar-open", isOpen);
    if (menuButton) {
      menuButton.setAttribute("aria-expanded", String(isOpen));
      const labelKey = isOpen ? "closeNavLabel" : "openNavLabel";
      const language = document.documentElement.lang;
      const messages = window.HRMessages[language];
      menuButton.dataset.i18nAriaLabel = labelKey;
      menuButton.setAttribute("aria-label", messages[labelKey]);
    }
  },

  bindNavigation() {
    const navigation = document.getElementById("portalNavigation");
    if (!navigation) return;

    const mobileQuery = window.matchMedia("(max-width: 820px), (hover: none)");
    const groups = Array.from(navigation.querySelectorAll("[data-navigation-group]"))
      .map((group) => {
        const toggle = group.querySelector("[data-navigation-toggle]");
        const flyout = group.querySelector(".sidebar__flyout");
        return {
          group,
          toggle,
          flyout,
          hovered: false,
          focused: false,
          pinned: false,
          dismissed: false
        };
      });

    function positionFlyout(state) {
      if (mobileQuery.matches || !state.group.classList.contains("is-open")) return;
      const groupTop = state.group.getBoundingClientRect().top;
      const maxTop = Math.max(12, window.innerHeight - state.flyout.offsetHeight - 12);
      state.flyout.style.top = `${Math.min(Math.max(12, groupTop), maxTop)}px`;
    }

    function updateGroup(state) {
      const isOpen = mobileQuery.matches
        ? state.pinned
        : state.pinned || (!state.dismissed && (state.hovered || state.focused));
      state.group.classList.toggle("is-open", isOpen);
      state.toggle.setAttribute("aria-expanded", String(isOpen));
      if (isOpen) positionFlyout(state);
    }

    function closeGroup(state, restoreFocus) {
      const wasOpen = state.group.classList.contains("is-open")
        || state.pinned || state.hovered || state.focused;
      state.pinned = false;
      state.dismissed = wasOpen;
      if (restoreFocus && state.group.contains(document.activeElement)) {
        state.toggle.focus();
      }
      updateGroup(state);
    }

    function closeAllGroups(restoreFocus) {
      groups.forEach((state) => closeGroup(state, restoreFocus));
    }

    function clearDismissalWhenLeaving(state) {
      if (!state.hovered && !state.focused && !state.pinned) {
        state.dismissed = false;
        updateGroup(state);
      }
    }

    groups.forEach((state) => {
      const { group, toggle, flyout } = state;

      group.addEventListener("pointerenter", (event) => {
        if (mobileQuery.matches || event.pointerType === "touch") return;
        state.hovered = true;
        state.dismissed = false;
        updateGroup(state);
      });

      group.addEventListener("pointerleave", (event) => {
        if (mobileQuery.matches || event.pointerType === "touch") return;
        state.hovered = false;
        clearDismissalWhenLeaving(state);
        updateGroup(state);
      });

      group.addEventListener("focusin", () => {
        state.focused = true;
        if (!mobileQuery.matches) updateGroup(state);
      });

      group.addEventListener("focusout", (event) => {
        state.focused = group.contains(event.relatedTarget);
        if (!state.focused) {
          clearDismissalWhenLeaving(state);
          updateGroup(state);
        }
      });

      toggle.addEventListener("click", () => {
        state.pinned = !state.pinned;
        state.dismissed = !state.pinned;
        updateGroup(state);
      });

      toggle.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          state.pinned = true;
          state.dismissed = false;
          updateGroup(state);
          flyout.querySelector("[data-portal-link]")?.focus();
        }
      });

      group.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && group.classList.contains("is-open")) {
          event.preventDefault();
          closeGroup(state, true);
        }
      });
    });

    function onViewportChange() {
      groups.forEach((state) => updateGroup(state));
    }

    navigation.addEventListener("scroll", onViewportChange, { passive: true });
    window.addEventListener("resize", onViewportChange);

    navigation.addEventListener("click", (event) => {
      if (event.target.closest("[data-navigation-toggle]")) return;
      if (event.target.closest("[data-portal-link]")) {
        closeAllGroups(false);
        this.setSidebarOpen(false);
      }
    });

    document.addEventListener("click", (event) => {
      if (!groups.some((state) => state.group.contains(event.target))) {
        closeAllGroups(true);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && groups.some((state) => state.group.classList.contains("is-open"))) {
        closeAllGroups(true);
      }
    });
  }
};
