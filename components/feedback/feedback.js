window.HRFeedback = {
  text(key, fallback) {
    return window.HRLocalization
      ? window.HRLocalization.translate(key)
      : fallback;
  },

  createAlert(options) {
    const config = options || {};
    const alert = document.createElement("div");
    alert.className = "ui-alert ui-alert--" + (config.type || "info");
    alert.setAttribute("role", config.type === "error" ? "alert" : "status");

    if (config.title) {
      const title = document.createElement("strong");
      title.className = "ui-alert__title";
      title.textContent = config.title;
      alert.appendChild(title);
    }

    if (config.message) {
      const message = document.createElement("p");
      message.className = "ui-alert__message";
      message.textContent = config.message;
      alert.appendChild(message);
    }

    return alert;
  },

  createLoadingState(message) {
    const loading = document.createElement("div");
    const indicator = document.createElement("span");

    loading.className = "ui-loading";
    loading.setAttribute("role", "status");
    loading.setAttribute("aria-live", "polite");
    indicator.className = "ui-loading__indicator";
    indicator.setAttribute("aria-hidden", "true");

    const text = document.createElement("span");
    text.textContent = message || "";

    loading.append(indicator, text);
    return loading;
  },

  createEmptyState(options) {
    const config = options || {};
    const section = document.createElement("section");
    section.className = "ui-empty-state";
    section.setAttribute("role", "status");

    if (config.icon) {
      const icon = document.createElement("span");
      icon.className = "ui-empty-state__icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = config.icon;
      section.appendChild(icon);
    }

    if (config.title) {
      const title = document.createElement("h2");
      title.textContent = config.title;
      if (config.titleKey) title.dataset.i18n = config.titleKey;
      section.appendChild(title);
    }

    if (config.description) {
      const description = document.createElement("p");
      description.textContent = config.description;
      if (config.descriptionKey) description.dataset.i18n = config.descriptionKey;
      section.appendChild(description);
    }

    return section;
  },

  showToast(message, options) {
    const config = options || {};
    const toast = document.createElement("div");
    toast.className = "ui-toast ui-toast--" + (config.type || "info");
    toast.setAttribute("role", config.type === "error" ? "alert" : "status");
    toast.setAttribute("aria-live", config.type === "error" ? "assertive" : "polite");
    toast.textContent = message;

    let container = document.querySelector(".ui-toast-container");
    if (!container) {
      container = document.createElement("div");
      container.className = "ui-toast-container";
      container.setAttribute("aria-label", config.containerLabel || this.text("notificationsLabel", "Notifications"));
      document.body.appendChild(container);
    }

    container.appendChild(toast);
    window.setTimeout(() => {
      toast.remove();
      if (!container.childElementCount) container.remove();
    }, Number(config.duration) > 0 ? Number(config.duration) : 4000);

    return toast;
  },

  confirm(options) {
    const config = options || {};
    const dialog = document.createElement("dialog");
    const titleId = "confirmation-title-" + Date.now();
    const messageId = "confirmation-message-" + Date.now();
    const heading = document.createElement("h2");
    const message = document.createElement("p");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const confirm = document.createElement("button");

    dialog.className = "ui-dialog";
    dialog.setAttribute("aria-labelledby", titleId);
    dialog.setAttribute("aria-describedby", messageId);
    heading.id = titleId;
    heading.textContent = config.title || "";
    message.id = messageId;
    message.textContent = config.message || "";
    actions.className = "ui-dialog__actions";
    cancel.type = "button";
    cancel.className = "ui-button ui-button--secondary";
    cancel.textContent = config.cancelLabel || this.text("cancelLabel", "Cancel");
    confirm.type = "button";
    confirm.className = "ui-button ui-button--primary";
    confirm.textContent = config.confirmLabel || this.text("confirmLabel", "Confirm");

    actions.append(cancel, confirm);
    dialog.append(heading, message, actions);
    document.body.appendChild(dialog);

    const removeDialog = () => {
      if (dialog.open) dialog.close();
      dialog.remove();
    };

    cancel.addEventListener("click", removeDialog);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      removeDialog();
    });
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    confirm.addEventListener("click", () => {
      removeDialog();
      if (typeof config.onConfirm === "function") config.onConfirm();
    });

    dialog.showModal();
    return dialog;
  }
};
