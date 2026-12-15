class BudgetManager {
  constructor(userManager) {
    this.userManager = userManager;
  }

  getUser(userId) {
    const user = this.userManager.findUserById(userId);

    if (!user) {
      throw new Error("User not found.");
    }

    return user;
  }

  getMonthlyTransactions(userId, month) {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      throw new Error("Month must use the YYYY-MM format.");
    }

    const user = this.getUser(userId);

    return user.transactions.filter((transaction) =>
      transaction.date.startsWith(month),
    );
  }

  calculateTotal(transactions, type, status) {
    return transactions
      .filter(
        (transaction) =>
          transaction.type === type && transaction.status === status,
      )
      .reduce((total, transaction) => total + transaction.amount, 0);
  }

  getSummary(userId, month) {
    const transactions = this.getMonthlyTransactions(userId, month);

    const actualIncome = this.calculateTotal(transactions, "income", "actual");

    const actualExpenses = this.calculateTotal(
      transactions,
      "expense",
      "actual",
    );

    const plannedIncome = this.calculateTotal(
      transactions,
      "income",
      "planned",
    );

    const plannedExpenses = this.calculateTotal(
      transactions,
      "expense",
      "planned",
    );

    const actualBalance = actualIncome - actualExpenses;
    const plannedBalance = plannedIncome - plannedExpenses;

    return {
      month,
      actualIncome,
      actualExpenses,
      actualBalance,
      plannedIncome,
      plannedExpenses,
      plannedBalance,
      warning: plannedExpenses > plannedIncome,
    };
  }

  getExpensesByCategory(userId, month, status = "actual") {
    const transactions = this.getMonthlyTransactions(userId, month);

    const expenses = transactions.filter(
      (transaction) =>
        transaction.type === "expense" && transaction.status === status,
    );

    const categoryTotals = {};

    expenses.forEach((transaction) => {
      if (!categoryTotals[transaction.category]) {
        categoryTotals[transaction.category] = 0;
      }

      categoryTotals[transaction.category] += transaction.amount;
    });

    return categoryTotals;
  }

  getBudgetWarning(userId, month) {
    const summary = this.getSummary(userId, month);

    if (!summary.warning) {
      return null;
    }

    return {
      message: "Planned expenses exceed planned income.",
      difference: summary.plannedExpenses - summary.plannedIncome,
    };
  }
}

module.exports = BudgetManager;
