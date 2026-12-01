window.HRFormFields = {
  create(options) {
    const config = options || {};
    const wrapper = document.createElement("div");
    const id = config.id || config.name || "field-" + Date.now();
    const errorId = id + "-error";
    const controlType = config.type || "text";
    let control;

    wrapper.className = "form-field" + (config.error ? " form-field--invalid" : "");

    const label = document.createElement("label");
    label.className = "form-field__label";
    label.htmlFor = id;
    label.textContent = config.label || "";
    if (config.required) {
      const required = document.createElement("span");
      required.className = "form-field__required";
      required.setAttribute("aria-hidden", "true");
      required.textContent = " *";
      label.appendChild(required);
    }

    if (controlType === "textarea") {
      control = document.createElement("textarea");
      control.rows = Number(config.rows) > 0 ? Number(config.rows) : 4;
    } else if (controlType === "select") {
      control = document.createElement("select");
      if (config.placeholder) {
        const placeholderOption = document.createElement("option");
        placeholderOption.value = "";
        placeholderOption.textContent = config.placeholder;
        control.appendChild(placeholderOption);
      }

      (config.options || []).forEach((option) => {
        const item = document.createElement("option");
        item.value = option.value == null ? "" : String(option.value);
        item.textContent = option.label == null ? item.value : String(option.label);
        control.appendChild(item);
      });
    } else {
      control = document.createElement("input");
      control.type = controlType;
    }

    control.id = id;
    control.className = "form-field__control";
    if (config.placeholder && controlType !== "select") {
      control.placeholder = config.placeholder;
    }
    if (config.name) control.name = config.name;
    if (config.value != null) control.value = String(config.value);
    if (config.required) control.required = true;
    if (config.disabled) control.disabled = true;

    if (config.error) {
      control.setAttribute("aria-invalid", "true");
      control.setAttribute("aria-describedby", errorId);
    } else if (config.helpText) {
      control.setAttribute("aria-describedby", id + "-help");
    }

    wrapper.append(label, control);

    if (config.helpText && !config.error) {
      const help = document.createElement("small");
      help.className = "form-field__help";
      help.id = id + "-help";
      help.textContent = config.helpText;
      wrapper.appendChild(help);
    }

    if (config.error) {
      const error = document.createElement("small");
      error.className = "form-field__error";
      error.id = errorId;
      error.setAttribute("role", "alert");
      error.textContent = config.error;
      wrapper.appendChild(error);
    }

    return wrapper;
  }
};
