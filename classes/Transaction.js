class Transaction {
  constructor(
    id,
    name,
    amount,
    type,
    category,
    date,
    status = "actual",
    recurrence = "none",
  ) {
    this.id = id;
    this.name = name;
    this.amount = amount;
    this.type = type;
    this.category = category;
    this.date = date;
    this.status = status;
    this.recurrence = recurrence;
  }
}

module.exports = Transaction;
