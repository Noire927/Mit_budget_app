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

    if (!this.isValidDate(transaction.date)) {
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

    if (
      !transaction.occurrenceStatuses ||
      typeof transaction.occurrenceStatuses !== "object" ||
      Array.isArray(transaction.occurrenceStatuses)
    ) {
      throw new Error("Invalid occurrence statuses.");
    }

    for (const status of Object.values(transaction.occurrenceStatuses)) {
      if (!["actual", "planned"].includes(status)) {
        throw new Error("Invalid occurrence status.");
      }
    }
  }

  addTransaction(userId, transaction) {
    const user = this.getUser(userId);

    if (!transaction.occurrenceStatuses) {
      transaction.occurrenceStatuses = {};
    }

    this.validateTransaction(transaction);

    transaction.name = transaction.name.trim();
    transaction.category = transaction.category.trim();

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
      occurrenceStatuses: {
        ...(transaction.occurrenceStatuses || {}),
        ...(updates.occurrenceStatuses || {}),
      },
    };

    this.validateTransaction(updatedTransaction);

    updatedTransaction.name = updatedTransaction.name.trim();
    updatedTransaction.category = updatedTransaction.category.trim();

    Object.assign(transaction, updatedTransaction);

    this.userManager.saveUsers();

    return transaction;
  }

  updateOccurrenceStatus(userId, transactionId, occurrenceDate, status) {
    const user = this.getUser(userId);

    const transaction = user.transactions.find(
      (item) => item.id === transactionId,
    );

    if (!transaction) {
      throw new Error("Transaction not found.");
    }

    if (!this.isValidDate(occurrenceDate)) {
      throw new Error("A valid occurrence date is required.");
    }

    if (!["actual", "planned"].includes(status)) {
      throw new Error("Invalid occurrence status.");
    }

    if (transaction.recurrence === "none") {
      throw new Error("This transaction does not repeat.");
    }

    const occurrences = this.getOccurrencesInMonth(
      transaction,
      occurrenceDate.slice(0, 7),
    );

    const occurrenceExists = occurrences.some(
      (occurrence) => occurrence.date === occurrenceDate,
    );

    if (!occurrenceExists) {
      throw new Error("Occurrence not found.");
    }

    if (!transaction.occurrenceStatuses) {
      transaction.occurrenceStatuses = {};
    }

    transaction.occurrenceStatuses[occurrenceDate] = status;

    this.userManager.saveUsers();

    return {
      ...transaction,
      date: occurrenceDate,
      status,
    };
  }

  removeTransaction(userId, transactionId) {
    const user = this.getUser(userId);

    const index = user.transactions.findIndex(
      (transaction) => transaction.id === transactionId,
    );

    if (index === -1) {
      throw new Error("Transaction not found.");
    }

    user.transactions.splice(index, 1);

    this.userManager.saveUsers();

    return true;
  }

  findTransaction(userId, transactionId) {
    const user = this.getUser(userId);

    return user.transactions.find(
      (transaction) => transaction.id === transactionId,
    );
  }

  isValidDate(date) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return false;
    }

    const parsedDate = new Date(`${date}T00:00:00Z`);

    return (
      !Number.isNaN(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === date
    );
  }

  getOccurrencesInMonth(transaction, month) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new Error("Invalid month format. Expected a valid YYYY-MM.");
    }

    const [year, monthNumber] = month.split("-").map(Number);

    const monthStart = new Date(Date.UTC(year, monthNumber - 1, 1));

    const monthEnd = new Date(Date.UTC(year, monthNumber, 0));

    const startDate = new Date(`${transaction.date}T00:00:00Z`);

    if (startDate > monthEnd) {
      return [];
    }

    const occurrences = [];

    const today = new Date().toISOString().slice(0, 10);

    function addOccurrence(date) {
      const occurrenceDate = date.toISOString().slice(0, 10);

      let status;

      if (
        transaction.occurrenceStatuses &&
        transaction.occurrenceStatuses[occurrenceDate]
      ) {
        status = transaction.occurrenceStatuses[occurrenceDate];
      } else if (transaction.status === "planned" || occurrenceDate === transaction.date) {
        status = transaction.status;
      } else if (occurrenceDate > today) {
        status = "planned";
      } else {
        status = "actual";
      }

      occurrences.push({
        ...transaction,
        date: occurrenceDate,
        status,
      });
    }

    if (transaction.recurrence === "none") {
      if (startDate >= monthStart && startDate <= monthEnd) {
        addOccurrence(startDate);
      }

      return occurrences;
    }

    if (transaction.recurrence === "weekly") {
      const millisecondsPerDay = 24 * 60 * 60 * 1000;

      const daysBetween = Math.floor(
        (monthStart - startDate) / millisecondsPerDay,
      );

      const weeksToAdd = Math.max(0, Math.ceil(daysBetween / 7));

      const firstOccurrence = new Date(startDate);

      firstOccurrence.setUTCDate(firstOccurrence.getUTCDate() + weeksToAdd * 7);

      const currentDate = new Date(firstOccurrence);

      while (currentDate <= monthEnd) {
        addOccurrence(currentDate);

        currentDate.setUTCDate(currentDate.getUTCDate() + 7);
      }
    }

    if (transaction.recurrence === "monthly") {
      const originalDay = startDate.getUTCDate();

      const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

      const occurrenceDate = new Date(
        Date.UTC(year, monthNumber - 1, Math.min(originalDay, lastDay)),
      );

      if (occurrenceDate >= startDate) {
        addOccurrence(occurrenceDate);
      }
    }

    if (transaction.recurrence === "yearly") {
      const originalMonth = startDate.getUTCMonth();

      if (originalMonth === monthNumber - 1) {
        const originalDay = startDate.getUTCDate();

        const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

        const occurrenceDate = new Date(
          Date.UTC(year, originalMonth, Math.min(originalDay, lastDay)),
        );

        if (occurrenceDate >= startDate) {
          addOccurrence(occurrenceDate);
        }
      }
    }

    return occurrences;
  }

  getMonthlyTransactions(userId, month) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new Error("Invalid month format. Expected a valid YYYY-MM.");
    }

    const user = this.getUser(userId);

    return user.transactions.flatMap((transaction) =>
      this.getOccurrencesInMonth(transaction, month),
    );
  }

  getTransactions(userId, filters = {}) {
    const user = this.getUser(userId);

    let transactions;

    if (filters.month) {
      transactions = this.getMonthlyTransactions(userId, filters.month);
    } else {
      transactions = user.transactions;
    }

    if (filters.type) {
      transactions = transactions.filter(
        (transaction) => transaction.type === filters.type,
      );
    }

    if (filters.status) {
      transactions = transactions.filter(
        (transaction) => transaction.status === filters.status,
      );
    }

    if (filters.category) {
      transactions = transactions.filter(
        (transaction) => transaction.category === filters.category,
      );
    }

    return transactions;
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
