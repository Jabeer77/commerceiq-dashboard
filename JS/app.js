
import { orders } from "./data.js";

import {
  generateAnalytics,
  validateOrders,
  ANALYSIS_DATE
} from "./pipeline.js";

import {
  formatCurrency,
  formatDate
} from "./utils.js";

// ========================================
// 1. INITIALIZE APPLICATION
// ========================================

const select = (selector) => document.querySelector(selector);

const validation = validateOrders(orders);

if (!validation.isValid) {
  console.error("Dataset validation failed:", validation.errors);

  const errorState = select("#error-state");
  const errorMessage = select("#error-message");
  const dashboardContent = select("#dashboard-content");

  if (errorState) errorState.hidden = false;

  if (errorMessage) {
    errorMessage.textContent =
      "Invalid order data. Please check the dataset.";
  }

  if (dashboardContent) dashboardContent.hidden = true;

  throw new Error("Invalid dataset. Application stopped.");
}

let selectedRange = 30;

let analytics = generateAnalytics(
  orders,
  ANALYSIS_DATE,
  selectedRange
);

let dashboardOrders = [];
let filteredOrders = [];

let notificationsEnabled = true;

// ========================================
// 2. DATE RANGE MANAGEMENT
// ========================================

const getRangeLabel = () => {
  if (selectedRange === "all") return "All Time";
  return `Last ${selectedRange} Days`;
};

const updateDateRange = () => {
  const startDate = selectedRange === "all"
    ? null
    : getDateRangeStartForDashboard();

  dashboardOrders = orders.filter(order =>
    order.date <= ANALYSIS_DATE &&
    (startDate === null || order.date >= startDate)
  );

  analytics = generateAnalytics(
    orders,
    ANALYSIS_DATE,
    selectedRange === "all" ? null : Number(selectedRange)
  );

  // Update the dashboard statistics and visualizations.
  updateStatistics();
  populateCategoryFilter();
  filterOrders();
  renderRevenueChart();
  renderCategories();
  renderProducts();
  renderCustomers();

  const revenueNote = document.querySelector(
    ".stat-card__note"
  );

  if (revenueNote) {
    revenueNote.textContent = getRangeLabel();
  }
};

const getDateRangeStartForDashboard = () => {
  const date = new Date(`${ANALYSIS_DATE}T00:00:00Z`);

  date.setUTCDate(
    date.getUTCDate() - (Number(selectedRange) - 1)
  );

  return date.toISOString().slice(0, 10);
};

// ========================================
// 3. TOAST NOTIFICATIONS
// ========================================

const showToast = (message) => {
  if (!notificationsEnabled) return;

  const toast = select("#toast");

  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("toast--visible");

  setTimeout(() => {
    toast.classList.remove("toast--visible");
  }, 3000);
};

// ========================================
// 4. UPDATE STATISTICS
// ========================================

const updateStatistics = () => {
  select("#total-revenue").textContent =
    analytics.formattedTotalRevenue;

  select("#completed-orders").textContent =
    analytics.completedOrders;

  select("#average-order-value").textContent =
    analytics.formattedAverageOrderValue;

  select("#total-categories").textContent =
    analytics.categoryCount;
};

// ========================================
// 5. POPULATE CATEGORY FILTER
// ========================================

const populateCategoryFilter = () => {
  const categoryFilter = select("#category-filter");
  const previousValue = categoryFilter.value || "all";

  const categories = [
    ...new Set(dashboardOrders.map(order => order.category))
  ].sort();

  categoryFilter.innerHTML = `
    <option value="all">All Categories</option>

    ${categories.map(category => `
      <option value="${category}">${category}</option>
    `).join("")}
  `;

  categoryFilter.value = categories.includes(previousValue)
    ? previousValue
    : "all";
};

// ========================================
// 6. RENDER ORDERS TABLE
// ========================================

const renderOrders = () => {
  const tableBody = select("#orders-table-body");

  select("#orders-count").textContent =
    `Showing ${filteredOrders.length} of ${dashboardOrders.length} orders`;

  if (filteredOrders.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="orders-empty">
          No orders found. Try changing your filters.
        </td>
      </tr>
    `;

    return;
  }

  tableBody.innerHTML = filteredOrders
    .map(order => `
      <tr>
        <td><strong>${order.id}</strong></td>
        <td>${order.customer}</td>
        <td>${order.category}</td>
        <td>${formatCurrency(order.amount)}</td>
        <td>
          <span class="status status--${order.status}">
            ${order.status}
          </span>
        </td>
        <td>${formatDate(order.date)}</td>
      </tr>
    `)
    .join("");
};

// ========================================
// 7. SEARCH AND FILTER ORDERS
// ========================================

const filterOrders = () => {
  const searchTerm = select("#order-search")
    .value.trim().toLowerCase();

  const selectedStatus = select("#status-filter").value;
  const selectedCategory = select("#category-filter").value;

  filteredOrders = dashboardOrders.filter(order => {
    const matchesSearch =
      order.id.toLowerCase().includes(searchTerm) ||
      order.customer.toLowerCase().includes(searchTerm);

    const matchesStatus =
      selectedStatus === "all" ||
      order.status === selectedStatus;

    const matchesCategory =
      selectedCategory === "all" ||
      order.category === selectedCategory;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  renderOrders();
};

// ========================================
// 8. CLEAR FILTERS
// ========================================

const clearFilters = () => {
  select("#order-search").value = "";
  select("#status-filter").value = "all";
  select("#category-filter").value = "all";

  filterOrders();

  showToast("All order filters have been cleared.");
};

// ========================================
// 9. CSV EXPORT HELPER
// ========================================

const downloadCSV = (headers, rows, filename) => {
  const escapeCSV = (value) =>
    `"${String(value).replace(/"/g, '""')}"`;

  const csvContent = [
    headers,
    ...rows
  ]
    .map(row => row.map(escapeCSV).join(","))
    .join("\r\n");

  const blob = new Blob(
    ["\uFEFF" + csvContent],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const downloadLink = document.createElement("a");

  downloadLink.href = url;
  downloadLink.download = filename;

  document.body.appendChild(downloadLink);
  downloadLink.click();
  downloadLink.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// ========================================
// 10. EXPORT ORDERS TO CSV
// ========================================

const exportOrders = () => {
  if (filteredOrders.length === 0) {
    showToast("There are no orders available to export.");
    return;
  }

  const headers = [
    "Order ID",
    "Customer",
    "Category",
    "Amount",
    "Status",
    "Date"
  ];

  const rows = filteredOrders.map(order => [
    order.id,
    order.customer,
    order.category,
    order.amount.toFixed(2),
    order.status,
    order.date
  ]);

  downloadCSV(headers, rows, "commerceiq-orders.csv");

  showToast("Orders report exported successfully.");
};

// ========================================
// 11. REVENUE CHART
// ========================================

const renderRevenueChart = () => {
  const chart = select("#revenue-chart");

  const dailyRevenue = analytics.orders.reduce(
    (result, order) => {
      result[order.date] =
        (result[order.date] || 0) + order.amount;

      return result;
    },
    {}
  );

  const dailyData = Object.entries(dailyRevenue)
    .map(([date, revenue]) => ({ date, revenue }))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (dailyData.length === 0) {
    chart.innerHTML = "<p>No revenue data available.</p>";
    return;
  }

  const highestRevenue = Math.max(
    ...dailyData.map(day => day.revenue),
    1
  );

  chart.innerHTML = `
    <div class="revenue-chart">
      <div class="revenue-chart__bars">

        ${dailyData.map(day => {
          const height =
            (day.revenue / highestRevenue) * 100;

          return `
            <div
              class="revenue-chart__column"
              title="${day.date}: ${formatCurrency(day.revenue)}"
            >
              <div
                class="revenue-chart__bar"
                style="height: ${height}%"
              ></div>

              <small>${day.date.slice(8)}</small>
            </div>
          `;
        }).join("")}

      </div>
    </div>
  `;
};

// ========================================
// 12. REVENUE CHART MENU
// ========================================

const setupRevenueMenu = () => {
  const menuButton = select("#revenue-menu-button");
  const menu = select("#revenue-menu");

  if (!menuButton || !menu) return;

  const closeMenu = () => {
    menu.hidden = true;
    menuButton.setAttribute("aria-expanded", "false");
  };

  menuButton.addEventListener("click", event => {
    event.stopPropagation();

    const isOpening = menu.hidden;

    menu.hidden = !isOpening;
    menuButton.setAttribute(
      "aria-expanded",
      String(isOpening)
    );
  });

  menu.addEventListener("click", event => {
    const actionButton = event.target.closest(
      "[data-chart-action]"
    );

    if (!actionButton) return;

    const action = actionButton.dataset.chartAction;

    if (action === "refresh") {
      renderRevenueChart();
      showToast("Revenue chart refreshed.");
    }

    if (action === "download") {
      if (analytics.orders.length === 0) {
        showToast("No revenue data available to export.");
      } else {
        const headers = [
          "Order ID",
          "Customer",
          "Category",
          "Revenue",
          "Date"
        ];

        const rows = analytics.orders.map(order => [
          order.id,
          order.customer,
          order.category,
          order.amount.toFixed(2),
          order.date
        ]);

        downloadCSV(
          headers,
          rows,
          "commerceiq-revenue.csv"
        );

        showToast("Revenue chart data downloaded.");
      }
    }

    if (action === "details") {
      showToast(
        `${getRangeLabel()}: ${formatCurrency(analytics.totalRevenue)} revenue from ${analytics.completedOrders} completed orders.`
      );
    }

    closeMenu();
  });

  document.addEventListener("click", event => {
    if (
      !menu.contains(event.target) &&
      !menuButton.contains(event.target)
    ) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });
};

// ========================================
// 13. CATEGORY CHART
// ========================================

const renderCategories = () => {
  const container = select("#category-breakdown");
  const categories = analytics.categoryPerformance;

  if (categories.length === 0) {
    container.innerHTML = "<p>No category data available.</p>";
    return;
  }

  const highestRevenue = Math.max(
    ...categories.map(category => category.revenue),
    1
  );

  container.innerHTML = categories
    .map(category => {
      const percentage =
        (category.revenue / highestRevenue) * 100;

      return `
        <div class="category-item">
          <div class="category-item__header">
            <strong>${category.name}</strong>
            <span>${formatCurrency(category.revenue)}</span>
          </div>

          <div class="category-item__track">
            <div
              class="category-item__bar"
              style="width: ${percentage}%"
            ></div>
          </div>

          <small>
            ${category.orderCount} completed orders
          </small>
        </div>
      `;
    })
    .join("");
};

// ========================================
// 14. PRODUCTS SECTION
// ========================================

const renderProducts = () => {
  const container = select("#products-content");
  const categories = analytics.categoryPerformance;

  if (categories.length === 0) {
    container.innerHTML = "<p>No product data available.</p>";
    return;
  }

  container.innerHTML = `
    <div class="category-list">
      ${categories.map(category => `
        <div class="category-item">
          <div class="category-item__header">
            <strong>${category.name}</strong>
            <span>${formatCurrency(category.revenue)}</span>
          </div>

          <small>
            ${category.orderCount} completed orders
          </small>
        </div>
      `).join("")}
    </div>

    <p class="products-summary">
      Total product categories:
      <strong>${categories.length}</strong>
    </p>
  `;
};

// ========================================
// 15. CUSTOMERS SECTION
// ========================================

const renderCustomers = () => {
  const container = select("#customers-content");

  const customerData = dashboardOrders.reduce(
    (result, order) => {
      if (!result[order.customer]) {
        result[order.customer] = {
          name: order.customer,
          orderCount: 0,
          totalSpent: 0
        };
      }

      result[order.customer].orderCount++;

      if (order.status === "completed") {
        result[order.customer].totalSpent += order.amount;
      }

      return result;
    },
    {}
  );

  const customers = Object.values(customerData)
    .sort((a, b) => b.orderCount - a.orderCount);

  if (customers.length === 0) {
    container.innerHTML = "<p>No customer data available.</p>";
    return;
  }

  container.innerHTML = `
    <div class="table-wrapper">
      <table class="orders-table">
        <thead>
          <tr>
            <th>Customer</th>
            <th>Total Orders</th>
            <th>Completed Spending</th>
          </tr>
        </thead>

        <tbody>
          ${customers.map(customer => `
            <tr>
              <td><strong>${customer.name}</strong></td>
              <td>${customer.orderCount}</td>
              <td>${formatCurrency(customer.totalSpent)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    <p class="products-summary">
      Total customers:
      <strong>${customers.length}</strong>
    </p>
  `;
};

// ========================================
// 16. DATE RANGE EVENT
// ========================================

const setupDateRange = () => {
  const dateSelect = select("#date-range-select");

  if (!dateSelect) return;

  dateSelect.addEventListener("change", () => {
    selectedRange = dateSelect.value === "all"
      ? "all"
      : Number(dateSelect.value);

    updateDateRange();

    showToast(`Dashboard updated: ${getRangeLabel()}.`);
  });
};

// ========================================
// 17. SIDEBAR NAVIGATION
// ========================================

const setupSidebarNavigation = () => {
  const navLinks = document.querySelectorAll(
    ".sidebar__link[data-section]"
  );

  const pageTitle = select("#page-title");
  const breadcrumb = select("#page-breadcrumb");

  const closeMobileSidebar = () => {
    const sidebar = select("#sidebar");
    const menuButton = select("#mobile-menu-toggle");

    sidebar.classList.remove("sidebar--open");

    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute(
      "aria-label",
      "Open navigation menu"
    );
  };

  const navigateToSection = (link) => {
    const sectionId = link.dataset.section;
    const target = document.getElementById(sectionId);

    if (!target) return;

    navLinks.forEach(item => {
      item.classList.remove("sidebar__link--active");
      item.removeAttribute("aria-current");
    });

    link.classList.add("sidebar__link--active");
    link.setAttribute("aria-current", "page");

    const title = link.textContent.trim();

    pageTitle.textContent = title;
    breadcrumb.textContent = `Dashboard / ${title}`;

    target.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    closeMobileSidebar();
  };

  navLinks.forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();
      navigateToSection(link);
    });
  });

  const menuButton = select("#mobile-menu-toggle");

  menuButton?.addEventListener("click", () => {
    const sidebar = select("#sidebar");
    const isOpen = sidebar.classList.toggle("sidebar--open");

    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute(
      "aria-label",
      isOpen ? "Close navigation menu" : "Open navigation menu"
    );
  });

  document.addEventListener("click", event => {
    const sidebar = select("#sidebar");

    if (
      sidebar &&
      !sidebar.contains(event.target) &&
      !menuButton?.contains(event.target)
    ) {
      closeMobileSidebar();
    }
  });
};

// ========================================
// 18. SETTINGS AND HELP MODALS
// ========================================

const setupSidebarModals = () => {
  const openModal = (modalId) => {
    const modal = select(modalId);

    if (!modal) return;

    modal.classList.add("modal--visible");
    modal.setAttribute("aria-hidden", "false");

    modal.querySelector("[data-close-modal]")?.focus();
  };

  const closeModal = (modal) => {
    if (!modal) return;

    modal.classList.remove("modal--visible");
    modal.setAttribute("aria-hidden", "true");
  };

  select('[data-action="settings"]')?.addEventListener(
    "click",
    event => {
      event.preventDefault();
      openModal("#settings-modal");
    }
  );

  select('[data-action="help"]')?.addEventListener(
    "click",
    event => {
      event.preventDefault();
      openModal("#help-modal");
    }
  );

  document.querySelectorAll("[data-close-modal]").forEach(button => {
    button.addEventListener("click", () => {
      closeModal(button.closest(".modal"));
    });
  });

  document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("click", event => {
      if (event.target === modal) closeModal(modal);
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      document.querySelectorAll(".modal--visible").forEach(closeModal);
    }
  });

  // Compact mode
  select("#compact-mode")?.addEventListener("change", event => {
    document.body.classList.toggle(
      "compact-mode",
      event.target.checked
    );

    showToast(
      event.target.checked
        ? "Compact layout enabled."
        : "Compact layout disabled."
    );
  });

  // Notifications
  select("#notifications-enabled")?.addEventListener(
    "change",
    event => {
      notificationsEnabled = event.target.checked;

      if (notificationsEnabled) {
        showToast("Notifications enabled.");
      }
    }
  );

  // Save settings
  select("#save-settings")?.addEventListener("click", () => {
    closeModal(select("#settings-modal"));
    showToast("Settings saved successfully!");
  });

  // Reset settings
  select("#reset-settings")?.addEventListener("click", () => {
    select("#compact-mode").checked = false;
    select("#notifications-enabled").checked = true;

    document.body.classList.remove("compact-mode");
    notificationsEnabled = true;

    showToast("Settings restored to defaults.");
  });

  // Notification button
  select("#notification-btn")?.addEventListener("click", () => {
    showToast("You're all caught up. No new notifications.");
  });
};

// ========================================
// 19. GENERAL EVENT LISTENERS
// ========================================

const setupDashboardEvents = () => {
  select("#order-search")?.addEventListener("input", filterOrders);
  select("#status-filter")?.addEventListener("change", filterOrders);
  select("#category-filter")?.addEventListener("change", filterOrders);

  select("#clear-filters")?.addEventListener("click", clearFilters);
  select("#export-btn")?.addEventListener("click", exportOrders);

  select("#retry-btn")?.addEventListener("click", () => {
    initializeDashboard();
  });
};

// ========================================
// 20. INITIALIZE DASHBOARD
// ========================================

const initializeDashboard = () => {
  const dateSelect = select("#date-range-select");

  selectedRange = dateSelect
    ? (dateSelect.value === "all" ? "all" : Number(dateSelect.value))
    : 30;

  updateDateRange();

  setupDateRange();
  setupRevenueMenu();
  setupSidebarNavigation();
  setupSidebarModals();
  setupDashboardEvents();

  console.log("CommerceIQ initialized successfully.");
  console.log("Dataset validation:", validation);
  console.log("Analytics summary:", analytics);
};

// ========================================
// 21. START APPLICATION
// ========================================

initializeDashboard();
