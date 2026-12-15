const UserManager = require("../classes/UserManager");
const User = require("../classes/User");
const fs = require("fs");
const path = require("path");

const testFile = path.join(__dirname, "test-users.json");

describe("UserManager", () => {
  beforeEach(() => {
    fs.writeFileSync(testFile, "[]");
  });

  afterAll(() => {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  });

  test("should start with an empty user list", () => {
    const userManager = new UserManager(testFile);

    expect(userManager.users).toEqual([]);
  });

  test("should add and save a user", () => {
    const userManager = new UserManager(testFile);

    const user = new User("1", "test@example.com", "hashedPassword");

    userManager.addUser(user);

    const savedUsers = JSON.parse(fs.readFileSync(testFile, "utf8"));

    expect(savedUsers).toHaveLength(1);
    expect(savedUsers[0].email).toBe("test@example.com");
  });

  test("should find a user by email", () => {
    const userManager = new UserManager(testFile);

    const user = new User("1", "test@example.com", "hashedPassword");

    userManager.addUser(user);

    expect(userManager.findUserByEmail("test@example.com")).toEqual(user);
  });

  test("should load saved users as User objects", () => {
    const userManager = new UserManager(testFile);

    const user = new User("1", "test@example.com", "hashedPassword");

    userManager.addUser(user);

    const loadedManager = new UserManager(testFile);

    expect(loadedManager.users[0]).toBeInstanceOf(User);
    expect(loadedManager.users[0].email).toBe("test@example.com");
  });
});
