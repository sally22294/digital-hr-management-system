window.HRFilterBar = {
  text(key, fallback) {
    return window.HRLocalization
      ? window.HRLocalization.translate(key)
      : fallback;
  },

  createSearch(options) {
    const config = options || {};
    const label = document.createElement("label");
    const input = document.createElement("input");
    label.className = "filter-control";
    input.type = "search";
    input.className = "form-field__control";
    input.name = config.name || "search";
    input.placeholder = config.placeholder || "";
    input.setAttribute("aria-label", config.label || config.placeholder || this.text("searchLabel", "Search"));
    if (config.value) input.value = config.value;
    label.appendChild(input);
    return label;
  },

  createStatus(options) {
    const config = options || {};
    const label = document.createElement("label");
    const select = document.createElement("select");
    label.className = "filter-control";
    select.className = "form-field__control";
    select.name = config.name || "status";
    select.setAttribute("aria-label", config.label || this.text("statusLabel", "Status"));

    if (config.placeholder) {
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = config.placeholder;
      select.appendChild(placeholder);
    }

    (config.options || []).forEach((option) => {
      const item = document.createElement("option");
      item.value = option.value == null ? "" : String(option.value);
      item.textContent = option.label == null ? item.value : String(option.label);
      select.appendChild(item);
    });

    if (config.value != null) select.value = String(config.value);
    label.appendChild(select);
    return label;
  },

  createDate(options) {
    const config = options || {};
    const label = document.createElement("label");
    const input = document.createElement("input");
    label.className = "filter-control";
    input.type = "date";
    input.className = "form-field__control";
    input.name = config.name || "date";
    input.setAttribute("aria-label", config.label || this.text("dateLabel", "Date"));
    if (config.value) input.value = config.value;
    label.appendChild(input);
    return label;
  },

  createLayout(controls, options) {
    const config = options || {};
    const layout = document.createElement("div");
    layout.className = "filter-bar";
    layout.setAttribute("role", "search");
    layout.setAttribute("aria-label", config.label || this.text("filtersLabel", "Filters"));

    (controls || []).forEach((control) => {
      if (control instanceof Node) layout.appendChild(control);
    });

    return layout;
  }
};
