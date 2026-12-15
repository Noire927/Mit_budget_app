const CategoryManager = require("../classes/CategoryManager");
const UserManager = require("../classes/UserManager");
const User = require("../classes/User");
const fs = require("fs");
const path = require("path");

const testFile = path.join(__dirname, "test-category-users.json");

describe("CategoryManager", () => {
  let userManager;
  let categoryManager;
  let user;

  beforeEach(() => {
    fs.writeFileSync(testFile, "[]");

    userManager = new UserManager(testFile);

    user = new User("user-1", "test@example.com", "hashedPassword");

    userManager.addUser(user);

    categoryManager = new CategoryManager(userManager);
  });

  afterAll(() => {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  });

  test("should create default categories", () => {
    const categories = categoryManager.initializeCategories(user.id);

    expect(categories.length).toBeGreaterThan(0);
    expect(categories.some((category) => category.name === "Salary")).toBe(
      true,
    );
    expect(categories.some((category) => category.name === "Food")).toBe(true);
  });

  test("should add a custom category", () => {
    categoryManager.initializeCategories(user.id);

    const category = categoryManager.addCategory(user.id, "Pets", "expense");

    expect(category.name).toBe("Pets");
    expect(category.type).toBe("expense");
    expect(category.isDefault).toBe(false);
  });

  test("should reject an empty category name", () => {
    expect(() => {
      categoryManager.addCategory(user.id, " ", "expense");
    }).toThrow("Category name is required.");
  });

  test("should reject an invalid category type", () => {
    expect(() => {
      categoryManager.addCategory(user.id, "Pets", "invalid");
    }).toThrow("Invalid category type.");
  });

  test("should prevent duplicate categories", () => {
    categoryManager.initializeCategories(user.id);

    expect(() => {
      categoryManager.addCategory(user.id, "Food", "expense");
    }).toThrow("already exists");
  });

  test("should not allow default categories to be deleted", () => {
    const categories = categoryManager.initializeCategories(user.id);
    const foodCategory = categories.find(
      (category) => category.name === "Food",
    );

    expect(() => {
      categoryManager.removeCategory(user.id, foodCategory.id);
    }).toThrow("cannot be deleted");
  });

  test("should remove a custom category", () => {
    const category = categoryManager.addCategory(user.id, "Pets", "expense");

    const result = categoryManager.removeCategory(user.id, category.id);

    expect(result).toBe(true);
    expect(categoryManager.getCategories(user.id)).not.toContain(category);
  });

  test("should filter categories by type", () => {
    categoryManager.initializeCategories(user.id);

    const incomeCategories = categoryManager.getCategories(user.id, "income");

    expect(
      incomeCategories.every((category) => category.type === "income"),
    ).toBe(true);
  });

  test("should save categories to JSON", () => {
    categoryManager.initializeCategories(user.id);

    const savedUsers = JSON.parse(fs.readFileSync(testFile, "utf8"));

    expect(savedUsers[0].categories.length).toBeGreaterThan(0);
  });
});
