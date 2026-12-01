window.HRDataTable = {
  create(options) {
    const config = options || {};
    const columns = Array.isArray(config.columns) ? config.columns : [];
    const sourceRows = Array.isArray(config.rows) ? config.rows.slice() : [];
    const pageSize = Math.max(1, Number(config.pageSize) || 10);
    const text = (key, fallback) => window.HRLocalization
      ? window.HRLocalization.translate(key)
      : fallback;
    let currentPage = 1;
    let sortKey = "";
    let sortDirection = "asc";

    const section = document.createElement("section");
    const table = document.createElement("table");
    const tableHead = document.createElement("thead");
    const tableBody = document.createElement("tbody");
    const pagination = document.createElement("div");
    const status = document.createElement("span");
    const previous = document.createElement("button");
    const next = document.createElement("button");

    section.className = "data-table";
    table.className = "data-table__table";
    table.setAttribute("aria-label", config.label || text("tableLabel", "Data table"));
    tableHead.className = "data-table__head";
    tableBody.className = "data-table__body";
    pagination.className = "data-table__pagination";
    pagination.setAttribute("aria-label", config.paginationLabel || text("paginationLabel", "Table pagination"));
    status.className = "data-table__page-status";
    status.setAttribute("aria-live", "polite");
    previous.type = "button";
    previous.className = "ui-button ui-button--secondary";
    previous.textContent = config.previousLabel || text("previousLabel", "Previous");
    next.type = "button";
    next.className = "ui-button ui-button--secondary";
    next.textContent = config.nextLabel || text("nextLabel", "Next");

    const renderRows = () => {
      const sortedRows = sourceRows.slice();
      if (sortKey) {
        const column = columns.find((item) => item.key === sortKey);
        const getter = column && typeof column.sortValue === "function"
          ? column.sortValue
          : (row) => row[sortKey];

        sortedRows.sort((left, right) => {
          const leftValue = getter(left);
          const rightValue = getter(right);
          const comparison = typeof leftValue === "number" && typeof rightValue === "number"
            ? leftValue - rightValue
            : String(leftValue == null ? "" : leftValue).localeCompare(
              String(rightValue == null ? "" : rightValue),
              undefined,
              { numeric: true, sensitivity: "base" }
            );
          return sortDirection === "asc" ? comparison : -comparison;
        });
      }

      const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize));
      currentPage = Math.min(currentPage, pageCount);
      const start = (currentPage - 1) * pageSize;
      const pageRows = sortedRows.slice(start, start + pageSize);
      tableBody.replaceChildren();

      if (!sourceRows.length) {
        const emptyRow = document.createElement("tr");
        const emptyCell = document.createElement("td");
        emptyCell.colSpan = Math.max(1, columns.length + (config.actions ? 1 : 0));
        emptyCell.appendChild(window.HRFeedback.createEmptyState({
          title: config.emptyTitle || "",
          description: config.emptyMessage || ""
        }));
        emptyRow.appendChild(emptyCell);
        tableBody.appendChild(emptyRow);
      } else {
        pageRows.forEach((row, rowIndex) => {
          const tableRow = document.createElement("tr");

          columns.forEach((column) => {
            const cell = document.createElement("td");
            const value = typeof column.render === "function"
              ? column.render(row)
              : row[column.key];

            if (value instanceof Node) {
              cell.appendChild(value);
            } else {
              cell.textContent = value == null ? "" : String(value);
            }
            tableRow.appendChild(cell);
          });

          if (typeof config.actions === "function") {
            const actionCell = document.createElement("td");
            const actionArea = document.createElement("div");
            actionArea.className = "data-table__row-actions";
            const rowActions = config.actions(row);
            (Array.isArray(rowActions) ? rowActions : []).forEach((action) => {
              const button = document.createElement("button");
              button.type = "button";
              button.className = "ui-button ui-button--text";
              button.textContent = action.label;
              button.setAttribute("aria-label", action.ariaLabel || action.label);
              button.addEventListener("click", () => {
                if (typeof action.onClick === "function") action.onClick(row, rowIndex);
              });
              actionArea.appendChild(button);
            });
            actionCell.appendChild(actionArea);
            tableRow.appendChild(actionCell);
          }

          tableBody.appendChild(tableRow);
        });
      }

      status.textContent = (config.pageLabel || text("pageLabel", "Page")) + " " + currentPage + " / " + pageCount;
      previous.disabled = currentPage <= 1 || !sourceRows.length;
      next.disabled = currentPage >= pageCount || !sourceRows.length;
    };

    const headerRow = document.createElement("tr");
    columns.forEach((column) => {
      const heading = document.createElement("th");
      heading.scope = "col";

      if (column.sortable) {
        heading.setAttribute("aria-sort", "none");
        const sortButton = document.createElement("button");
        sortButton.type = "button";
        sortButton.className = "data-table__sort";
        sortButton.textContent = column.label;
        sortButton.setAttribute("aria-label", (config.sortLabel || text("sortLabel", "Sort by")) + " " + column.label);
        sortButton.addEventListener("click", () => {
          if (sortKey === column.key) {
            sortDirection = sortDirection === "asc" ? "desc" : "asc";
          } else {
            sortKey = column.key;
            sortDirection = "asc";
          }
          tableHead.querySelectorAll("th").forEach((header) => {
            if (header.hasAttribute("aria-sort")) header.setAttribute("aria-sort", "none");
          });
          heading.setAttribute("aria-sort", sortDirection === "asc" ? "ascending" : "descending");
          currentPage = 1;
          renderRows();
        });
        heading.appendChild(sortButton);
      } else {
        heading.textContent = column.label || "";
      }

      headerRow.appendChild(heading);
    });

    if (typeof config.actions === "function") {
      const actionHeading = document.createElement("th");
      actionHeading.scope = "col";
      actionHeading.textContent = config.actionsLabel || text("actionsLabel", "Actions");
      headerRow.appendChild(actionHeading);
    }

    tableHead.appendChild(headerRow);
    table.append(tableHead, tableBody);
    previous.addEventListener("click", () => {
      currentPage -= 1;
      renderRows();
    });
    next.addEventListener("click", () => {
      currentPage += 1;
      renderRows();
    });
    pagination.append(previous, status, next);
    section.append(table, pagination);
    renderRows();

    return section;
  }
};
