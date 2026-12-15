class Transaction {
  constructor(id, name, amount, type, category, date, recurring) {
    this.id = id;
    this.name = name;
    this.amount = amount;
    this.type = type;
    this.category = category;
    this.date = date;
    this.recurring = recurring;
  }
}

module.exports = Transaction;
