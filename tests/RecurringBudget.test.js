const TransactionManager = require("../classes/TransactionManager");
const BudgetManager = require("../classes/BudgetManager");
const UserManager = require("../classes/UserManager");
const User = require("../classes/User");

const fs = require("fs");
const path = require("path");

const testFile = path.join(__dirname, "recurring-budget-test-users.json");

describe("Recurring transactions in budget calculations", () => {
  let userManager;
  let transactionManager;
  let budgetManager;
  let user;

  beforeEach(() => {
    fs.writeFileSync(testFile, "[]");

    userManager = new UserManager(testFile);
    transactionManager = new TransactionManager(userManager);
    budgetManager = new BudgetManager(userManager, transactionManager);

    user = new User("test-user-id", "test@example.com", "password-hash");

    userManager.addUser(user);
  });

  afterAll(() => {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  });

  test("should include recurring expenses in the monthly budget", () => {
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

    const summary = budgetManager.getSummary(user.id, "2026-03");

    expect(summary.plannedExpenses).toBe(6000);
    expect(summary.plannedIncome).toBe(0);
    expect(summary.plannedBalance).toBe(-6000);
  });

  test("should include recurring income in the monthly budget", () => {
    transactionManager.createTransaction(
      user.id,
      "Løn",
      15000,
      "income",
      "Løn",
      "2026-01-01",
      "planned",
      "monthly",
    );

    const summary = budgetManager.getSummary(user.id, "2026-03");

    expect(summary.plannedIncome).toBe(15000);
    expect(summary.plannedExpenses).toBe(0);
    expect(summary.plannedBalance).toBe(15000);
  });

  test("should warn when recurring expenses exceed recurring income", () => {
    transactionManager.createTransaction(
      user.id,
      "Løn",
      5000,
      "income",
      "Løn",
      "2026-01-01",
      "planned",
      "monthly",
    );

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

    const summary = budgetManager.getSummary(user.id, "2026-03");
    const warning = budgetManager.getBudgetWarning(user.id, "2026-03");

    expect(summary.warning).toBe(true);
    expect(warning).not.toBeNull();
    expect(warning.difference).toBe(1000);
  });

  test("should not warn when recurring income covers recurring expenses", () => {
    transactionManager.createTransaction(
      user.id,
      "Løn",
      15000,
      "income",
      "Løn",
      "2026-01-01",
      "planned",
      "monthly",
    );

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

    const summary = budgetManager.getSummary(user.id, "2026-03");
    const warning = budgetManager.getBudgetWarning(user.id, "2026-03");

    expect(summary.warning).toBe(false);
    expect(warning).toBeNull();
  });

  test("should include recurring expenses in category statistics", () => {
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

    const expenses = budgetManager.getExpensesByCategory(
      user.id,
      "2026-03",
      "planned",
    );

    expect(expenses["Bolig"]).toBe(6000);
  });
});
