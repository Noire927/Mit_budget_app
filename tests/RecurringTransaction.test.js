const TransactionManager = require("../classes/TransactionManager");
const UserManager = require("../classes/UserManager");
const User = require("../classes/User");

const fs = require("fs");
const path = require("path");

const testFile = path.join(__dirname, "recurring-test-users.json");

describe("Recurring transactions", () => {
  let userManager;
  let transactionManager;
  let user;

  beforeEach(() => {
    fs.writeFileSync(testFile, "[]");

    userManager = new UserManager(testFile);
    transactionManager = new TransactionManager(userManager);

    user = new User("test-user-id", "test@example.com", "password-hash");

    userManager.addUser(user);
  });

  afterAll(() => {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  });

  test("should repeat a monthly transaction", () => {
    transactionManager.createTransaction(
      user.id,
      "Husleje",
      6000,
      "expense",
      "Bolig",
      "2026-01-01",
      "planned",
      "monthly",
    );

    const transactions = transactionManager.getMonthlyTransactions(
      user.id,
      "2026-03",
    );

    expect(transactions).toHaveLength(1);
    expect(transactions[0].date).toBe("2026-03-01");
    expect(transactions[0].amount).toBe(6000);
  });

  test("should repeat a weekly transaction", () => {
    transactionManager.createTransaction(
      user.id,
      "Ugentlig indkomst",
      500,
      "income",
      "Løn",
      "2026-03-02",
      "planned",
      "weekly",
    );

    const transactions = transactionManager.getMonthlyTransactions(
      user.id,
      "2026-03",
    );

    expect(transactions).toHaveLength(5);

    expect(transactions.map((transaction) => transaction.date)).toEqual([
      "2026-03-02",
      "2026-03-09",
      "2026-03-16",
      "2026-03-23",
      "2026-03-30",
    ]);
  });

  test("should repeat a yearly transaction", () => {
    transactionManager.createTransaction(
      user.id,
      "Årlig betaling",
      1200,
      "expense",
      "Regninger",
      "2025-06-10",
      "planned",
      "yearly",
    );

    const transactions = transactionManager.getMonthlyTransactions(
      user.id,
      "2026-06",
    );

    expect(transactions).toHaveLength(1);
    expect(transactions[0].date).toBe("2026-06-10");
  });

  test("should not repeat a transaction without recurrence", () => {
    transactionManager.createTransaction(
      user.id,
      "Engangsbetaling",
      300,
      "expense",
      "Mad",
      "2026-03-10",
      "planned",
      "none",
    );

    const transactions = transactionManager.getMonthlyTransactions(
      user.id,
      "2026-04",
    );

    expect(transactions).toHaveLength(0);
  });

  test("should remove future occurrences when a recurring transaction is deleted", () => {
    const transaction = transactionManager.createTransaction(
      user.id,
      "Husleje",
      6000,
      "expense",
      "Bolig",
      "2026-01-01",
      "planned",
      "monthly",
    );

    transactionManager.removeTransaction(user.id, transaction.id);

    const transactions = transactionManager.getMonthlyTransactions(
      user.id,
      "2026-03",
    );

    expect(transactions).toHaveLength(0);
  });

  test("should use the last day of the month when the original date is the 31st", () => {
    transactionManager.createTransaction(
      user.id,
      "Månedlig betaling",
      400,
      "expense",
      "Regninger",
      "2026-01-31",
      "planned",
      "monthly",
    );

    const transactions = transactionManager.getMonthlyTransactions(
      user.id,
      "2026-02",
    );

    expect(transactions).toHaveLength(1);
    expect(transactions[0].date).toBe("2026-02-28");
  });

  test("should not include a recurring transaction before its start date", () => {
    transactionManager.createTransaction(
      user.id,
      "Husleje",
      6000,
      "expense",
      "Bolig",
      "2026-04-01",
      "planned",
      "monthly",
    );

    const transactions = transactionManager.getMonthlyTransactions(
      user.id,
      "2026-03",
    );

    expect(transactions).toHaveLength(0);
  });

  test("should reject a month outside the calendar", () => {
    expect(() => {
      transactionManager.getMonthlyTransactions(user.id, "2026-13");
    }).toThrow("valid YYYY-MM");
  });
});
