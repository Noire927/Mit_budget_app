class TransactionManager {
  constructor() {
    this.transactions = [];
  }

  addTransaction(transaction) {
    this.transactions.push(transaction);
  }

  removeTransaction(id) {
    this.transactions = this.transactions.filter(
      (transaction) => transaction.id !== id,
    );
  }

  findTransaction(id) {
    return this.transactions.find((transaction) => transaction.id === id);
  }

  getTransactions() {
    return this.transactions;
  }
}

module.exports = TransactionManager;
