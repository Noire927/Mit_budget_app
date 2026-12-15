const Category = require("./Category");
const crypto = require("crypto");

class CategoryManager {
  constructor(userManager) {
    this.userManager = userManager;
  }

  getUser(userId) {
    const user = this.userManager.findUserById(userId);

    if (!user) {
      throw new Error("User not found.");
    }

    return user;
  }

  createDefaultCategories() {
    const categories = [
      { name: "Salary", type: "income" },
      { name: "Other income", type: "income" },
      { name: "Housing", type: "expense" },
      { name: "Food", type: "expense" },
      { name: "Transport", type: "expense" },
      { name: "Entertainment", type: "expense" },
      { name: "Shopping", type: "expense" },
      { name: "Bills", type: "expense" },
      { name: "Other expenses", type: "expense" },
    ];

    return categories.map(
      (category) =>
        new Category(crypto.randomUUID(), category.name, category.type, true),
    );
  }

  initializeCategories(userId) {
    const user = this.getUser(userId);

    if (user.categories.length === 0) {
      user.categories = this.createDefaultCategories();
      this.userManager.saveUsers();
    }

    return user.categories;
  }

  addCategory(userId, name, type) {
    const user = this.getUser(userId);

    if (typeof name !== "string" || !name.trim()) {
      throw new Error("Category name is required.");
    }

    if (!["income", "expense"].includes(type)) {
      throw new Error("Invalid category type.");
    }

    const normalizedName = name.trim();

    const categoryExists = user.categories.some(
      (category) =>
        category.name.toLowerCase() === normalizedName.toLowerCase() &&
        category.type === type,
    );

    if (categoryExists) {
      throw new Error("This category already exists.");
    }

    const category = new Category(crypto.randomUUID(), normalizedName, type);

    user.categories.push(category);

    this.userManager.saveUsers();

    return category;
  }

  removeCategory(userId, categoryId) {
    const user = this.getUser(userId);

    const categoryIndex = user.categories.findIndex(
      (category) => category.id === categoryId,
    );

    if (categoryIndex === -1) {
      return false;
    }

    if (user.categories[categoryIndex].isDefault) {
      throw new Error("Default categories cannot be deleted.");
    }

    user.categories.splice(categoryIndex, 1);

    this.userManager.saveUsers();

    return true;
  }

  getCategories(userId, type = null) {
    const user = this.getUser(userId);

    if (!type) {
      return user.categories;
    }

    if (!["income", "expense"].includes(type)) {
      throw new Error("Invalid category type.");
    }

    return user.categories.filter((category) => category.type === type);
  }
}

module.exports = CategoryManager;
