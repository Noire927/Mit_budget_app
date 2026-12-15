const User = require("./User");
const fs = require("fs");
const path = require("path");

class UserManager {
  constructor(filePath = path.join(__dirname, "../data/users.json")) {
    this.users = [];
    this.filePath = filePath;

    this.loadUsers();
  }

  loadUsers() {
    const data = fs.readFileSync(this.filePath, "utf8");

    const users = JSON.parse(data);

    this.users = users.map(
      (user) =>
        new User(
          user.id,
          user.email,
          user.passwordHash,
          user.transactions || [],
          user.categories || [],
        ),
    );
  }

  saveUsers() {
    const data = JSON.stringify(this.users, null, 2);

    fs.writeFileSync(this.filePath, data);
  }

  addUser(user) {
    this.users.push(user);
    this.saveUsers();
  }

  findUserByEmail(email) {
    return this.users.find((user) => user.email === email);
  }

  findUserById(id) {
    return this.users.find((user) => user.id === id);
  }
}

module.exports = UserManager;
