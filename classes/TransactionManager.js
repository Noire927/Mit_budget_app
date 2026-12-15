const Transaction = require("./Transaction");
const crypto = require("crypto");

class TransactionManager {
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

  validateTransaction(transaction) {
    if (typeof transaction.name !== "string" || !transaction.name.trim()) {
      throw new Error("Transaction name is required.");
    }

    if (
      typeof transaction.amount !== "number" ||
      !Number.isFinite(transaction.amount) ||
      transaction.amount <= 0
    ) {
      throw new Error("Amount must be a positive number.");
    }

    if (!["income", "expense"].includes(transaction.type)) {
      throw new Error("Invalid transaction type.");
    }

    if (
      typeof transaction.category !== "string" ||
      !transaction.category.trim()
    ) {
      throw new Error("A category is required.");
    }

    if (
      typeof transaction.date !== "string" ||
      Number.isNaN(Date.parse(transaction.date))
    ) {
      throw new Error("A valid transaction date is required.");
    }

    if (!["actual", "planned"].includes(transaction.status)) {
      throw new Error("Invalid transaction status.");
    }

    if (
      !["none", "weekly", "monthly", "yearly"].includes(transaction.recurrence)
    ) {
      throw new Error("Invalid recurrence frequency.");
    }
  }

  addTransaction(userId, transaction) {
    const user = this.getUser(userId);

    if (!(transaction instanceof Transaction)) {
      throw new Error("Invalid transaction object.");
    }

    this.validateTransaction(transaction);

    transaction.name = transaction.name.trim();
    transaction.category = transaction.category.trim();

    if (user.transactions.some((item) => item.id === transaction.id)) {
      throw new Error("Transaction ID already exists.");
    }

    user.transactions.push(transaction);

    this.userManager.saveUsers();

    return transaction;
  }

  updateTransaction(userId, transactionId, updates) {
    const user = this.getUser(userId);

    const transaction = user.transactions.find(
      (item) => item.id === transactionId,
    );

    if (!transaction) {
      throw new Error("Transaction not found.");
    }

    const updatedTransaction = {
      ...transaction,
      ...updates,
      id: transaction.id,
    };

    this.validateTransaction(updatedTransaction);

    Object.assign(transaction, updatedTransaction);

    transaction.name = transaction.name.trim();
    transaction.category = transaction.category.trim();

    this.userManager.saveUsers();

    return transaction;
  }

  removeTransaction(userId, transactionId) {
    const user = this.getUser(userId);

    const transactionIndex = user.transactions.findIndex(
      (item) => item.id === transactionId,
    );

    if (transactionIndex === -1) {
      return false;
    }

    user.transactions.splice(transactionIndex, 1);

    this.userManager.saveUsers();

    return true;
  }

  findTransaction(userId, transactionId) {
    const user = this.getUser(userId);

    return user.transactions.find((item) => item.id === transactionId) || null;
  }

  getTransactions(userId, filters = {}) {
    const user = this.getUser(userId);

    return user.transactions.filter((transaction) => {
      if (filters.type && transaction.type !== filters.type) {
        return false;
      }

      if (filters.status && transaction.status !== filters.status) {
        return false;
      }

      if (filters.category && transaction.category !== filters.category) {
        return false;
      }

      if (filters.month && !transaction.date.startsWith(filters.month)) {
        return false;
      }

      return true;
    });
  }

  createTransaction(
    userId,
    name,
    amount,
    type,
    category,
    date,
    status = "actual",
    recurrence = "none",
  ) {
    const transaction = new Transaction(
      crypto.randomUUID(),
      name,
      amount,
      type,
      category,
      date,
      status,
      recurrence,
    );

    return this.addTransaction(userId, transaction);
  }
}

module.exports = TransactionManager;
