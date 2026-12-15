class User {
  constructor(id, email, passwordHash, transactions = [], categories = []) {
    this.id = id;
    this.email = email;
    this.passwordHash = passwordHash;
    this.transactions = transactions;
    this.categories = categories;
  }
}

module.exports = User;
