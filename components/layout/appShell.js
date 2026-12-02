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

    (primaryPortals || []).filter(canShowRoute).forEach((portal) => {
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
      number.textContent = portal.number;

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
