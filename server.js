const http = require("http");
const fs = require("fs");
const path = require("path");

const UserManager = require("./classes/UserManager");
const Authentication = require("./classes/Authentication");
const TransactionManager = require("./classes/TransactionManager");
const CategoryManager = require("./classes/CategoryManager");
const BudgetManager = require("./classes/BudgetManager");

const PORT = 3000;

const DATA_FOLDER = path.join(__dirname, "data");
const USERS_FILE = path.join(DATA_FOLDER, "users.json");

if (!fs.existsSync(DATA_FOLDER)) {
  fs.mkdirSync(DATA_FOLDER, { recursive: true });
}

if (!fs.existsSync(USERS_FILE)) {
  fs.writeFileSync(USERS_FILE, "[]");
}

const userManager = new UserManager(USERS_FILE);
const authentication = new Authentication(userManager);
const transactionManager = new TransactionManager(userManager);
const categoryManager = new CategoryManager(userManager);
const budgetManager = new BudgetManager(userManager, transactionManager);

function sendJSON(response, statusCode, data) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
  });

  response.end(JSON.stringify(data));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    const maxBodySize = 1024 * 1024;

    request.on("data", (chunk) => {
      body += chunk;

      if (body.length > maxBodySize) {
        reject(new Error("Request body is too large."));
        request.destroy();
      }
    });

    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON."));
      }
    });

    request.on("error", reject);
  });
}

function getAuthenticatedUser(request) {
  const authorization = request.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    throw new Error("Authentication required.");
  }

  const token = authorization.slice(7);
  const sessionUser = authentication.validateToken(token);

  if (!sessionUser) {
    throw new Error("Invalid or expired token.");
  }

  return userManager.findUserById(sessionUser.id);
}

function serveStaticFile(response, pathname) {
  let filePath;

  if (pathname === "/") {
    filePath = path.join(__dirname, "index.html");
  } else {
    const requestedPath = decodeURIComponent(pathname.slice(1));

    filePath = path.resolve(__dirname, requestedPath);

    if (filePath !== __dirname && !filePath.startsWith(__dirname + path.sep)) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    response.writeHead(404);
    response.end("File not found");
    return;
  }

  const extension = path.extname(filePath);

  const contentTypes = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "application/javascript",
    ".json": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
  };

  response.writeHead(200, {
    "Content-Type": contentTypes[extension] || "application/octet-stream",
  });

  fs.createReadStream(filePath).pipe(response);
}

async function handleRequest(request, response) {
  const url = new URL(
    request.url,
    `http://${request.headers.host || "localhost"}`,
  );

  const pathname = url.pathname;
  const method = request.method;

  try {
    // Register
    if (pathname === "/api/register" && method === "POST") {
      const body = await readBody(request);

      const result = await authentication.register(body.email, body.password);

      return sendJSON(response, 201, result);
    }

    // Login
    if (pathname === "/api/login" && method === "POST") {
      const body = await readBody(request);

      const result = await authentication.login(body.email, body.password);

      return sendJSON(response, 200, result);
    }

    // Logout
    if (pathname === "/api/logout" && method === "POST") {
      const authorization = request.headers.authorization;

      if (!authorization || !authorization.startsWith("Bearer ")) {
        return sendJSON(response, 401, {
          error: "Authentication required.",
        });
      }

      const token = authorization.slice(7);

      authentication.logout(token);

      return sendJSON(response, 200, {
        message: "Logged out successfully.",
      });
    }

    // Get current user
    if (pathname === "/api/me" && method === "GET") {
      const user = getAuthenticatedUser(request);

      return sendJSON(response, 200, {
        user: {
          id: user.id,
          email: user.email,
        },
      });
    }

    // Get monthly chart data
    if (pathname === "/api/budget/chart" && method === "GET") {
      const user = getAuthenticatedUser(request);
      const month = url.searchParams.get("month");

      if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return sendJSON(response, 400, {
          error: "A valid month is required.",
        });
      }

      const chart = {
        actualIncome: budgetManager.getTransactionsByCategory(
          user.id,
          month,
          "income",
          "actual",
        ),

        plannedIncome: budgetManager.getTransactionsByCategory(
          user.id,
          month,
          "income",
          "planned",
        ),

        actualExpenses: budgetManager.getTransactionsByCategory(
          user.id,
          month,
          "expense",
          "actual",
        ),

        plannedExpenses: budgetManager.getTransactionsByCategory(
          user.id,
          month,
          "expense",
          "planned",
        ),
      };

      return sendJSON(response, 200, { chart });
    }

    // Get budget summary
    if (pathname === "/api/budget" && method === "GET") {
      const user = getAuthenticatedUser(request);
      const month = url.searchParams.get("month");

      if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return sendJSON(response, 400, {
          error: "A valid month is required.",
        });
      }

      const summary = budgetManager.getSummary(user.id, month);

      return sendJSON(response, 200, { summary });
    }

    // Get expenses grouped by category
    if (pathname === "/api/budget/categories" && method === "GET") {
      const user = getAuthenticatedUser(request);

      const month = url.searchParams.get("month");
      const status = url.searchParams.get("status") || "actual";

      if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return sendJSON(response, 400, {
          error: "A valid month is required.",
        });
      }

      if (!["actual", "planned"].includes(status)) {
        return sendJSON(response, 400, {
          error: "Invalid transaction status.",
        });
      }

      const expenses = budgetManager.getExpensesByCategory(
        user.id,
        month,
        status,
      );

      return sendJSON(response, 200, { expenses });
    }

    // Get transactions
    if (pathname === "/api/transactions" && method === "GET") {
      const user = getAuthenticatedUser(request);

      const filters = {
        type: url.searchParams.get("type"),
        status: url.searchParams.get("status"),
        category: url.searchParams.get("category"),
        month: url.searchParams.get("month"),
      };

      const transactions = transactionManager.getTransactions(
        user.id,
        Object.fromEntries(
          Object.entries(filters).filter(([, value]) => value !== null),
        ),
      );

      return sendJSON(response, 200, { transactions });
    }

    // Create transaction
    if (pathname === "/api/transactions" && method === "POST") {
      const user = getAuthenticatedUser(request);
      const body = await readBody(request);

      const transaction = transactionManager.createTransaction(
        user.id,
        body.name,
        body.amount,
        body.type,
        body.category,
        body.date,
        body.status,
        body.recurrence,
      );

      return sendJSON(response, 201, { transaction });
    }

    // Update status of an individual recurring occurrence
    if (
      pathname.match(/^\/api\/transactions\/[^/]+\/occurrence$/) &&
      method === "PUT"
    ) {
      const user = getAuthenticatedUser(request);
      const transactionId = pathname.split("/")[3];
      const body = await readBody(request);

      const transaction = transactionManager.updateOccurrenceStatus(
        user.id,
        transactionId,
        body.date,
        body.status,
      );

      return sendJSON(response, 200, { transaction });
    }

    // Update transaction
    const transactionMatch = pathname.match(/^\/api\/transactions\/([^/]+)$/);

    if (transactionMatch && method === "PUT") {
      const user = getAuthenticatedUser(request);
      const transactionId = transactionMatch[1];
      const body = await readBody(request);

      const transaction = transactionManager.updateTransaction(
        user.id,
        transactionId,
        body,
      );

      return sendJSON(response, 200, { transaction });
    }

    // Delete transaction
    if (transactionMatch && method === "DELETE") {
      const user = getAuthenticatedUser(request);
      const transactionId = transactionMatch[1];

      transactionManager.removeTransaction(user.id, transactionId);

      return sendJSON(response, 200, {
        message: "Transaction deleted successfully.",
      });
    }

    // Get categories
    if (pathname === "/api/categories" && method === "GET") {
      const user = getAuthenticatedUser(request);

      const categories = categoryManager.getCategories(user.id);

      return sendJSON(response, 200, { categories });
    }

    // Create category
    if (pathname === "/api/categories" && method === "POST") {
      const user = getAuthenticatedUser(request);
      const body = await readBody(request);

      const category = categoryManager.addCategory(
        user.id,
        body.name,
        body.type,
      );

      return sendJSON(response, 201, { category });
    }

    // Delete category
    const categoryMatch = pathname.match(/^\/api\/categories\/([^/]+)$/);

    if (categoryMatch && method === "DELETE") {
      const user = getAuthenticatedUser(request);
      const categoryId = categoryMatch[1];

      categoryManager.removeCategory(user.id, categoryId);

      return sendJSON(response, 200, {
        message: "Category deleted successfully.",
      });
    }

    // Serve frontend files
    if (method === "GET") {
      return serveStaticFile(response, pathname);
    }

    return sendJSON(response, 404, {
      error: "Route not found.",
    });
  } catch (error) {
    let statusCode = 400;

    if (
      error.message === "Authentication required." ||
      error.message === "Invalid or expired token."
    ) {
      statusCode = 401;
    }

    if (error.message === "User not found.") {
      statusCode = 404;
    }

    if (
      error.message === "Transaction not found." ||
      error.message === "Occurrence not found."
    ) {
      statusCode = 404;
    }

    console.error(error.message);

    if (!response.headersSent) {
      sendJSON(response, statusCode, {
        error: error.message || "An unexpected error occurred.",
      });
    }
  }
}

const server = http.createServer(handleRequest);

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
