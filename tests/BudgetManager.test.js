const BudgetManager = require("../classes/BudgetManager");
const UserManager = require("../classes/UserManager");
const User = require("../classes/User");
const Transaction = require("../classes/Transaction");
const fs = require("fs");
const path = require("path");

const testFile = path.join(__dirname, "test-budget-users.json");

describe("BudgetManager", () => {
  let userManager;
  let budgetManager;
  let user;

  beforeEach(() => {
    fs.writeFileSync(testFile, "[]");

    userManager = new UserManager(testFile);

    user = new User("user-1", "test@example.com", "hashedPassword");

    userManager.addUser(user);

    budgetManager = new BudgetManager(userManager);
  });

  afterAll(() => {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  });

  function addTransaction(
    name,
    amount,
    type,
    category,
    status,
    date = "2026-12-01",
  ) {
    const transaction = new Transaction(
      `transaction-${user.transactions.length + 1}`,
      name,
      amount,
      type,
      category,
      date,
      status,
    );

    user.transactions.push(transaction);
    userManager.saveUsers();
  }

  test("should calculate actual income", () => {
    addTransaction("Salary", 15000, "income", "Salary", "actual");
    addTransaction("Bonus", 2000, "income", "Other income", "actual");

    const summary = budgetManager.getSummary(user.id, "2026-12");

    expect(summary.actualIncome).toBe(17000);
  });

  test("should calculate actual expenses", () => {
    addTransaction("Rent", 5000, "expense", "Housing", "actual");
    addTransaction("Food", 2000, "expense", "Food", "actual");

    const summary = budgetManager.getSummary(user.id, "2026-12");

    expect(summary.actualExpenses).toBe(7000);
  });

  test("should calculate actual balance", () => {
    addTransaction("Salary", 15000, "income", "Salary", "actual");
    addTransaction("Rent", 5000, "expense", "Housing", "actual");

    const summary = budgetManager.getSummary(user.id, "2026-12");

    expect(summary.actualBalance).toBe(10000);
  });

  test("should calculate planned balance separately", () => {
    addTransaction("Expected salary", 15000, "income", "Salary", "planned");
    addTransaction("Planned rent", 6000, "expense", "Housing", "planned");

    const summary = budgetManager.getSummary(user.id, "2026-12");

    expect(summary.plannedIncome).toBe(15000);
    expect(summary.plannedExpenses).toBe(6000);
    expect(summary.plannedBalance).toBe(9000);
  });

  test("should warn when planned expenses exceed planned income", () => {
    addTransaction("Expected salary", 10000, "income", "Salary", "planned");
    addTransaction("Rent", 7000, "expense", "Housing", "planned");
    addTransaction("Bills", 4000, "expense", "Bills", "planned");

    const warning = budgetManager.getBudgetWarning(user.id, "2026-12");

    expect(warning).not.toBeNull();
    expect(warning.difference).toBe(1000);
  });

  test("should not warn when planned expenses are within planned income", () => {
    addTransaction("Expected salary", 15000, "income", "Salary", "planned");
    addTransaction("Rent", 5000, "expense", "Housing", "planned");

    const warning = budgetManager.getBudgetWarning(user.id, "2026-12");

    expect(warning).toBeNull();
  });

  test("should calculate expenses by category", () => {
    addTransaction("Groceries", 1000, "expense", "Food", "actual");
    addTransaction("Restaurant", 500, "expense", "Food", "actual");
    addTransaction("Rent", 5000, "expense", "Housing", "actual");

    const expenses = budgetManager.getExpensesByCategory(user.id, "2026-12");

    expect(expenses).toEqual({
      Food: 1500,
      Housing: 5000,
    });
  });

  test("should only calculate transactions from the selected month", () => {
    addTransaction("Salary", 15000, "income", "Salary", "actual", "2026-12-01");

    addTransaction(
      "Previous salary",
      12000,
      "income",
      "Salary",
      "actual",
      "2026-11-01",
    );

    const summary = budgetManager.getSummary(user.id, "2026-12");

    expect(summary.actualIncome).toBe(15000);
  });

  test("should reject an invalid month format", () => {
    expect(() => {
      budgetManager.getSummary(user.id, "December 2026");
    }).toThrow("YYYY-MM");
  });

  // Combined budget calculations

  test("should calculate total income", () => {
    addTransaction("Salary", 8000, "income", "Salary", "actual");
    addTransaction("Bonus", 500, "income", "Other income", "planned");

    const summary = budgetManager.getSummary(user.id, "2026-12");

    expect(summary.totalIncome).toBe(8500);
  });

  test("should calculate total expenses", () => {
    addTransaction("Rent", 5000, "expense", "Housing", "actual");
    addTransaction("Bills", 700, "expense", "Bills", "planned");

    const summary = budgetManager.getSummary(user.id, "2026-12");

    expect(summary.totalExpenses).toBe(5700);
  });

  test("should calculate expected balance", () => {
    addTransaction("Salary", 8000, "income", "Salary", "actual");
    addTransaction("Rent", 5000, "expense", "Housing", "actual");
    addTransaction("Bonus", 500, "income", "Other income", "planned");
    addTransaction("Bills", 700, "expense", "Bills", "planned");

    const summary = budgetManager.getSummary(user.id, "2026-12");
    const warning = budgetManager.getBudgetWarning(user.id, "2026-12");

    expect(summary.totalIncome).toBe(8500);
    expect(summary.totalExpenses).toBe(5700);
    expect(summary.expectedBalance).toBe(2800);
    expect(summary.warning).toBe(false);
    expect(warning).toBeNull();
  });

  test("should warn when total expenses exceed total income", () => {
    addTransaction("Salary", 8000, "income", "Salary", "actual");
    addTransaction("Rent", 5000, "expense", "Housing", "actual");
    addTransaction("Bills", 4000, "expense", "Bills", "planned");

    const summary = budgetManager.getSummary(user.id, "2026-12");
    const warning = budgetManager.getBudgetWarning(user.id, "2026-12");

    expect(summary.expectedBalance).toBe(-1000);
    expect(summary.warning).toBe(true);
    expect(warning).not.toBeNull();
    expect(warning.difference).toBe(1000);
  });
});
