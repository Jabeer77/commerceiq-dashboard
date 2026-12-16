
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(amount);
};

export const formatDate = (date) => {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date(`${date}T00:00:00`));
};

export const getDateRangeStart = (endDate, days = 30) => {
  const date = new Date(`${endDate}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() - (days - 1));

  return date.toISOString().slice(0, 10);
};
