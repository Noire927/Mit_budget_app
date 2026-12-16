const CategoryManager = require("../classes/CategoryManager");
const UserManager = require("../classes/UserManager");
const User = require("../classes/User");

const fs = require("fs");
const path = require("path");

const testFile = path.join(__dirname, "test-users.json");

describe("CategoryManager", () => {
  let userManager;
  let categoryManager;
  let user;

  beforeEach(() => {
    fs.writeFileSync(testFile, "[]");

    userManager = new UserManager(testFile);
    categoryManager = new CategoryManager(userManager);

    user = new User("test-user-id", "test@example.com", "password-hash");

    userManager.addUser(user);
  });

  afterAll(() => {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  });

  test("should create default categories", () => {
    const categories = categoryManager.initializeCategories(user.id);

    expect(categories.length).toBeGreaterThan(0);

    expect(categories.some((category) => category.name === "Løn")).toBe(true);
    expect(categories.some((category) => category.name === "Mad")).toBe(true);

    expect(categories.some((category) => category.isDefault)).toBe(true);
  });

  test("should add a custom category", () => {
    categoryManager.initializeCategories(user.id);

    const category = categoryManager.addCategory(user.id, "Kæledyr", "expense");

    expect(category.name).toBe("Kæledyr");
    expect(category.type).toBe("expense");
    expect(category.isDefault).toBe(false);
  });

  test("should not allow an empty category name", () => {
    expect(() => {
      categoryManager.addCategory(user.id, "", "expense");
    }).toThrow("Category name is required.");
  });

  test("should not allow an invalid category type", () => {
    expect(() => {
      categoryManager.addCategory(user.id, "Kæledyr", "invalid");
    }).toThrow("Invalid category type.");
  });

  test("should prevent duplicate categories", () => {
    categoryManager.initializeCategories(user.id);

    expect(() => {
      categoryManager.addCategory(user.id, "Mad", "expense");
    }).toThrow("already exists");
  });

  test("should not allow default categories to be deleted", () => {
    const categories = categoryManager.initializeCategories(user.id);

    const foodCategory = categories.find((category) => category.name === "Mad");

    expect(() => {
      categoryManager.removeCategory(user.id, foodCategory.id);
    }).toThrow("cannot be deleted");
  });

  test("should remove a custom category", () => {
    const category = categoryManager.addCategory(user.id, "Kæledyr", "expense");

    const result = categoryManager.removeCategory(user.id, category.id);

    expect(result).toBe(true);

    const categories = categoryManager.getCategories(user.id);

    expect(categories.some((item) => item.id === category.id)).toBe(false);
  });

  test("should filter categories by type", () => {
    categoryManager.initializeCategories(user.id);

    const incomeCategories = categoryManager.getCategories(user.id, "income");

    const expenseCategories = categoryManager.getCategories(user.id, "expense");

    expect(incomeCategories.length).toBeGreaterThan(0);
    expect(expenseCategories.length).toBeGreaterThan(0);

    expect(
      incomeCategories.every((category) => category.type === "income"),
    ).toBe(true);

    expect(
      expenseCategories.every((category) => category.type === "expense"),
    ).toBe(true);
  });

  test("should save custom categories to the JSON file", () => {
    const category = categoryManager.addCategory(user.id, "Kæledyr", "expense");

    const newUserManager = new UserManager(testFile);
    const savedUser = newUserManager.findUserById(user.id);

    expect(savedUser.categories).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: category.id,
          name: "Kæledyr",
          type: "expense",
        }),
      ]),
    );
  });
});
