const crypto = require("crypto");
const { promisify } = require("util");
const User = require("./User");

const scrypt = promisify(crypto.scrypt);

class Authentication {
  constructor(userManager) {
    this.userManager = userManager;
    this.sessions = new Map();
  }

  async hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");

    const hash = await scrypt(password, salt, 64);

    return `${salt}:${hash.toString("hex")}`;
  }

  async verifyPassword(password, storedHash) {
    const [salt, originalHash] = storedHash.split(":");

    if (!salt || !originalHash) {
      return false;
    }

    const hash = await scrypt(password, salt, 64);

    const originalBuffer = Buffer.from(originalHash, "hex");

    return (
      originalBuffer.length === hash.length &&
      crypto.timingSafeEqual(originalBuffer, hash)
    );
  }

  async register(email, password) {
    email = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Please enter a valid email address.");
    }

    if (typeof password !== "string" || password.length < 8) {
      throw new Error("Password must contain at least 8 characters.");
    }

    if (this.userManager.findUserByEmail(email)) {
      throw new Error("An account with this email already exists.");
    }

    const id = crypto.randomUUID();
    const passwordHash = await this.hashPassword(password);

    const user = {
      id,
      email,
      passwordHash,
    };

    const newUser = new User(id, email, passwordHash);

    this.userManager.addUser(newUser);

    const token = this.createSession(id);

    return {
      user: {
        id: user.id,
        email: user.email,
      },
      token,
    };
  }

  async login(email, password) {
    email = email.trim().toLowerCase();

    const user = this.userManager.findUserByEmail(email);

    if (!user) {
      throw new Error("Invalid email or password.");
    }

    const passwordIsCorrect = await this.verifyPassword(
      password,
      user.passwordHash,
    );

    if (!passwordIsCorrect) {
      throw new Error("Invalid email or password.");
    }

    const token = this.createSession(user.id);

    return {
      user: {
        id: user.id,
        email: user.email,
      },
      token,
    };
  }

  createSession(userId) {
    const token = crypto.randomBytes(32).toString("hex");

    this.sessions.set(token, userId);

    return token;
  }

  validateToken(token) {
    const userId = this.sessions.get(token);

    if (!userId) {
      return null;
    }

    const user = this.userManager.findUserById(userId);

    if (!user) {
      this.sessions.delete(token);
      return null;
    }

    return {
      id: user.id,
      email: user.email,
    };
  }

  logout(token) {
    return this.sessions.delete(token);
  }
}

module.exports = Authentication;
