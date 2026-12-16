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
      { name: "Løn", type: "income" },
      { name: "Anden indkomst", type: "income" },
      { name: "Bolig", type: "expense" },
      { name: "Lånafdrag", type: "expense" },
      { name: "Mad", type: "expense" },
      { name: "Transport", type: "expense" },
      { name: "Rejse", type: "expense" },
      { name: "Underholdning", type: "expense" },
      { name: "Shopping", type: "expense" },
      { name: "Regninger", type: "expense" },
      { name: "Andre udgifter", type: "expense" },
    ];

    return categories.map(
      (category) =>
        new Category(crypto.randomUUID(), category.name, category.type, true),
    );
  }

  migrateDefaultCategories(userId) {
    const user = this.getUser(userId);

    const translations = {
      Salary: "Løn",
      "Other income": "Anden indkomst",
      Housing: "Bolig",
      "Loan payments": "Lånafdrag",
      Transport: "Transport",
      Travel: "Rejse",
      Food: "Mad",
      Entertainment: "Underholdning",
      Shopping: "Shopping",
      Bills: "Regninger",
      "Other expenses": "Andre udgifter",
    };

    let changed = false;

    user.categories.forEach((category) => {
      if (category.isDefault && translations[category.name]) {
        const oldName = category.name;
        const newName = translations[oldName];

        category.name = newName;

        user.transactions.forEach((transaction) => {
          if (transaction.category === oldName) {
            transaction.category = newName;
          }
        });

        changed = true;
      }
    });

    if (changed) {
      this.userManager.saveUsers();
    }

    return user.categories;
  }

  initializeCategories(userId) {
    const user = this.getUser(userId);

    this.migrateDefaultCategories(userId);

    const defaultCategories = this.createDefaultCategories();

    const missingCategories = defaultCategories.filter(
      (defaultCategory) =>
        !user.categories.some(
          (category) =>
            category.name === defaultCategory.name &&
            category.type === defaultCategory.type,
        ),
    );

    if (missingCategories.length > 0) {
      user.categories.push(...missingCategories);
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
    const categories = this.initializeCategories(userId);

    if (!type) {
      return categories;
    }

    if (!["income", "expense"].includes(type)) {
      throw new Error("Invalid category type.");
    }

    return categories.filter((category) => category.type === type);
  }
}

module.exports = CategoryManager;
