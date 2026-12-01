window.HRBreadcrumbs = {
  create(items, options) {
    const config = options || {};
    const nav = document.createElement("nav");
    const list = document.createElement("ol");

    nav.className = "breadcrumbs";
    nav.setAttribute("aria-label", config.label || "Breadcrumb");
    nav.setAttribute("data-i18n-aria-label", "breadcrumbsLabel");
    list.className = "breadcrumbs__list";

    items.forEach((item, index) => {
      const listItem = document.createElement("li");
      listItem.className = "breadcrumbs__item";

      if (item.href && index < items.length - 1) {
        const link = document.createElement("a");
        link.href = item.href;
        link.dataset.i18n = item.labelKey;
        link.textContent = item.label || "";
        listItem.appendChild(link);
      } else {
        const current = document.createElement("span");
        current.dataset.i18n = item.labelKey;
        current.textContent = item.label || "";
        current.setAttribute("aria-current", "page");
        listItem.appendChild(current);
      }

      list.appendChild(listItem);
    });

    nav.appendChild(list);
    return nav;
  }
};
