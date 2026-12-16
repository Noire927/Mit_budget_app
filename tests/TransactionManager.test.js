const TransactionManager = require("../classes/TransactionManager");
const Transaction = require("../classes/Transaction");
const UserManager = require("../classes/UserManager");
const User = require("../classes/User");
const fs = require("fs");
const path = require("path");

const testFile = path.join(__dirname, "test-transaction-users.json");

describe("TransactionManager", () => {
  let userManager;
  let transactionManager;
  let user;

  beforeEach(() => {
    fs.writeFileSync(testFile, "[]");

    userManager = new UserManager(testFile);

    user = new User("user-1", "test@example.com", "hashedPassword");

    userManager.addUser(user);

    transactionManager = new TransactionManager(userManager);
  });

  afterAll(() => {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  });

  test("should add a transaction", () => {
    const transaction = new Transaction(
      "transaction-1",
      "Salary",
      15000,
      "income",
      "Salary",
      "2026-12-01",
      "actual",
      "monthly",
    );

    transactionManager.addTransaction(user.id, transaction);

    expect(user.transactions).toHaveLength(1);
    expect(user.transactions[0].name).toBe("Salary");
  });

  test("should reject an invalid transaction amount", () => {
    const transaction = new Transaction(
      "transaction-1",
      "Rent",
      -5000,
      "expense",
      "Housing",
      "2026-12-01",
    );

    expect(() => {
      transactionManager.addTransaction(user.id, transaction);
    }).toThrow("positive number");
  });

  test("should reject an impossible calendar date", () => {
    const transaction = new Transaction(
      "transaction-2",
      "Rent",
      5000,
      "expense",
      "Housing",
      "2026-02-31",
    );

    expect(() => {
      transactionManager.addTransaction(user.id, transaction);
    }).toThrow("valid transaction date");
  });

  test("should update a transaction", () => {
    const transaction = new Transaction(
      "transaction-1",
      "Rent",
      5000,
      "expense",
      "Housing",
      "2026-12-01",
    );

    transactionManager.addTransaction(user.id, transaction);

    transactionManager.updateTransaction(user.id, "transaction-1", {
      amount: 5500,
    });

    expect(
      transactionManager.findTransaction(user.id, "transaction-1").amount,
    ).toBe(5500);
  });

  test("should reject an invalid update", () => {
    const transaction = new Transaction(
      "transaction-1",
      "Rent",
      5000,
      "expense",
      "Housing",
      "2026-12-01",
    );

    transactionManager.addTransaction(user.id, transaction);

    expect(() => {
      transactionManager.updateTransaction(user.id, "transaction-1", {
        amount: -100,
      });
    }).toThrow("positive number");

    expect(transaction.amount).toBe(5000);
  });

  test("should remove a transaction", () => {
    const transaction = new Transaction(
      "transaction-1",
      "Rent",
      5000,
      "expense",
      "Housing",
      "2026-12-01",
    );

    transactionManager.addTransaction(user.id, transaction);

    const result = transactionManager.removeTransaction(
      user.id,
      "transaction-1",
    );

    expect(result).toBe(true);
    expect(user.transactions).toHaveLength(0);
  });

  test("should filter transactions by type and status", () => {
    transactionManager.createTransaction(
      user.id,
      "Salary",
      15000,
      "income",
      "Salary",
      "2026-12-01",
      "actual",
    );

    transactionManager.createTransaction(
      user.id,
      "Rent",
      5000,
      "expense",
      "Housing",
      "2026-12-01",
      "planned",
    );

    const results = transactionManager.getTransactions(user.id, {
      type: "expense",
      status: "planned",
    });

    expect(results).toHaveLength(1);
    expect(results[0].name).toBe("Rent");
  });

  test("should save transactions to JSON", () => {
    transactionManager.createTransaction(
      user.id,
      "Salary",
      15000,
      "income",
      "Salary",
      "2026-12-01",
    );

    const savedUsers = JSON.parse(fs.readFileSync(testFile, "utf8"));

    expect(savedUsers[0].transactions).toHaveLength(1);
    expect(savedUsers[0].transactions[0].name).toBe("Salary");
  });

  test("should keep transactions separate between users", () => {
    const secondUser = new User("user-2", "second@example.com", "anotherHash");

    userManager.addUser(secondUser);

    transactionManager.createTransaction(
      user.id,
      "Salary",
      15000,
      "income",
      "Salary",
      "2026-12-01",
    );

    expect(transactionManager.getTransactions(secondUser.id)).toHaveLength(0);
  });
});
