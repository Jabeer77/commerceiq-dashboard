
import {
  formatCurrency,
  formatDate,
  getDateRangeStart
} from "./utils.js";

export const ANALYSIS_DATE = "2026-11-07";

export const validateOrders = (orders) => {
  const validCategories = [
    "Electronics",
    "Clothing",
    "Home & Living",
    "Beauty"
  ];

  const validStatuses = [
    "completed",
    "pending",
    "cancelled"
  ];

  const requiredFields = [
    "id",
    "customer",
    "category",
    "amount",
    "status",
    "date"
  ];

  const errors = orders.flatMap((order, index) => {
    const orderErrors = [];

    requiredFields
      .filter(field =>
        order[field] === undefined ||
        order[field] === null ||
        order[field] === ""
      )
      .forEach(field =>
        orderErrors.push(`Order ${index + 1}: Missing ${field}`)
      );

    if (
      typeof order.amount !== "number" ||
      !Number.isFinite(order.amount) ||
      order.amount < 0
    ) {
      orderErrors.push(`Order ${index + 1}: Invalid amount`);
    }

    if (!validCategories.includes(order.category)) {
      orderErrors.push(`Order ${index + 1}: Invalid category`);
    }

    if (!validStatuses.includes(order.status)) {
      orderErrors.push(`Order ${index + 1}: Invalid status`);
    }

    if (
      typeof order.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(order.date) ||
      !Number.isFinite(Date.parse(`${order.date}T00:00:00Z`)) ||
      new Date(`${order.date}T00:00:00Z`).toISOString().slice(0, 10) !== order.date
    ) {
      orderErrors.push(`Order ${index + 1}: Invalid date`);
    }

    return orderErrors;
  });

  return {
    isValid: errors.length === 0,
    totalOrders: orders.length,
    errors
  };
};

export const generateAnalytics = (
  rawOrders,
  analysisDate = ANALYSIS_DATE,
  days = 30
) => {
  const startDate = days === null
    ? null
    : getDateRangeStart(analysisDate, days);

  const completedOrders = rawOrders
    .filter(order =>
      order.status === "completed" &&
      order.date <= analysisDate &&
      (startDate === null || order.date >= startDate)
    )
    .map(order => ({
      ...order,
      formattedDate: formatDate(order.date),
      formattedAmount: formatCurrency(order.amount)
    }));

  const totalRevenue = completedOrders.reduce(
    (total, order) => total + order.amount,
    0
  );

  const averageOrderValue = completedOrders.length
    ? totalRevenue / completedOrders.length
    : 0;

  const groupedCategories = completedOrders.reduce(
    (categories, order) => {
      const category = order.category;

      if (!categories[category]) {
        categories[category] = {
          name: category,
          revenue: 0,
          orderCount: 0,
          orders: []
        };
      }

      categories[category].revenue += order.amount;
      categories[category].orderCount += 1;
      categories[category].orders.push(order);

      return categories;
    },
    {}
  );

  const categoryPerformance = Object.values(groupedCategories)
    .map(category => ({
      ...category,
      formattedRevenue: formatCurrency(category.revenue),
      averageOrderValue: category.revenue / category.orderCount
    }))
    .sort((a, b) => b.revenue - a.revenue);

  return {
    analysisPeriod: {
      startDate,
      endDate: analysisDate
    },

    totalRawOrders: rawOrders.length,
    completedOrders: completedOrders.length,
    totalRevenue,
    formattedTotalRevenue: formatCurrency(totalRevenue),
    averageOrderValue,
    formattedAverageOrderValue: formatCurrency(averageOrderValue),
    categoryCount: categoryPerformance.length,
    categoryPerformance,
    orders: completedOrders
  };
};
