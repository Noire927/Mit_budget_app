class Category {
  constructor(id, name, type, isDefault = false) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.isDefault = isDefault;
  }
}

module.exports = Category;
