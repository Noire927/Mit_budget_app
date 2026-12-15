const User = require("./User");

class UserManager {
  constructor() {
    this.users = [];
  }

  addUser(user) {
    this.users.push(user);
  }

  findUserByEmail(email) {
    return this.users.find((user) => user.email === email);
  }

  findUserById(id) {
    return this.users.find((user) => user.id === id);
  }
}

module.exports = UserManager;
