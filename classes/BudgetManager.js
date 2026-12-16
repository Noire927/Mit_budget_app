const TransactionManager = require("./TransactionManager");

class BudgetManager {
  constructor(
    userManager,
    transactionManager = new TransactionManager(userManager),
  ) {
    this.userManager = userManager;
    this.transactionManager = transactionManager;
  }

  getUser(userId) {
    const user = this.userManager.findUserById(userId);

    if (!user) {
      throw new Error("User not found.");
    }

    return user;
  }

  getMonthlyTransactions(userId, month) {
    return this.transactionManager.getMonthlyTransactions(userId, month);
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

    const totalIncome = actualIncome + plannedIncome;
    const totalExpenses = actualExpenses + plannedExpenses;
    const expectedBalance = totalIncome - totalExpenses;

    return {
      month,
      actualIncome,
      actualExpenses,
      actualBalance,
      plannedIncome,
      plannedExpenses,
      plannedBalance,
      totalIncome,
      totalExpenses,
      expectedBalance,
      warning: expectedBalance < 0,
    };
  }

  getTransactionsByCategory(userId, month, type, status) {
    if (!["income", "expense"].includes(type)) {
      throw new Error("Invalid transaction type.");
    }

    if (!["actual", "planned"].includes(status)) {
      throw new Error("Invalid transaction status.");
    }

    const transactions = this.getMonthlyTransactions(userId, month);

    const filteredTransactions = transactions.filter(
      (transaction) =>
        transaction.type === type && transaction.status === status,
    );

    const categoryTotals = {};

    for (const transaction of filteredTransactions) {
      if (!categoryTotals[transaction.category]) {
        categoryTotals[transaction.category] = 0;
      }

      categoryTotals[transaction.category] += transaction.amount;
    }

    return categoryTotals;
  }

  getExpensesByCategory(userId, month, status = "actual") {
    return this.getTransactionsByCategory(userId, month, "expense", status);
  }

  getBudgetWarning(userId, month) {
    const summary = this.getSummary(userId, month);

    if (!summary.warning) {
      return null;
    }

    return {
      warning: true,
      plannedIncome: summary.plannedIncome,
      plannedExpenses: summary.plannedExpenses,
      difference: -summary.expectedBalance,
    };
  }
}

module.exports = BudgetManager;
