export const API_URL = "";

export const state = {
  token: sessionStorage.getItem("token"),
  currentUser: null,
  transactions: [],
  upcomingTransactions: [],
  categories: [],
  currentPage: "dashboard",
  currentTransactionType: "expense",
  currentWarningKey: null,
  currentWarningFingerprint: null,
  dashboardChartData: {},
  statisticsChartData: {},
};
