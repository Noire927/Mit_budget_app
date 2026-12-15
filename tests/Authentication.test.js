const Authentication = require("../classes/Authentication");
const UserManager = require("../classes/UserManager");
const fs = require("fs");
const path = require("path");

const testFile = path.join(__dirname, "test-auth-users.json");

describe("Authentication", () => {
  let userManager;
  let authentication;

  beforeEach(() => {
    fs.writeFileSync(testFile, "[]");

    userManager = new UserManager(testFile);
    authentication = new Authentication(userManager);
  });

  afterAll(() => {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  });

  test("should register a new user", async () => {
    const result = await authentication.register(
      "test@example.com",
      "password123",
    );

    expect(result.user.email).toBe("test@example.com");
    expect(result.token).toBeDefined();
    expect(userManager.users).toHaveLength(1);
  });

  test("should store a hashed password instead of the original password", async () => {
    await authentication.register("test@example.com", "password123");

    const user = userManager.findUserByEmail("test@example.com");

    expect(user.passwordHash).not.toBe("password123");
    expect(user.passwordHash).toContain(":");
  });

  test("should prevent duplicate email addresses", async () => {
    await authentication.register("test@example.com", "password123");

    await expect(
      authentication.register("test@example.com", "anotherpassword"),
    ).rejects.toThrow("already exists");
  });

  test("should reject invalid email addresses", async () => {
    await expect(
      authentication.register("invalid-email", "password123"),
    ).rejects.toThrow("valid email");
  });

  test("should reject passwords shorter than 8 characters", async () => {
    await expect(
      authentication.register("test@example.com", "short"),
    ).rejects.toThrow("8 characters");
  });

  test("should log in with the correct password", async () => {
    await authentication.register("test@example.com", "password123");

    const result = await authentication.login(
      "test@example.com",
      "password123",
    );

    expect(result.user.email).toBe("test@example.com");
    expect(result.token).toBeDefined();
  });

  test("should reject an incorrect password", async () => {
    await authentication.register("test@example.com", "password123");

    await expect(
      authentication.login("test@example.com", "wrongpassword"),
    ).rejects.toThrow("Invalid email or password");
  });

  test("should validate and invalidate session tokens", async () => {
    const result = await authentication.register(
      "test@example.com",
      "password123",
    );

    expect(authentication.validateToken(result.token).email).toBe(
      "test@example.com",
    );

    expect(authentication.logout(result.token)).toBe(true);

    expect(authentication.validateToken(result.token)).toBeNull();
  });
});
