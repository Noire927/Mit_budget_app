const crypto = require("crypto");

class Authentication {
  constructor(userManager) {
    this.userManager = userManager;
  }
}

module.exports = Authentication;
