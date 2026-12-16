// ==========================================
// 1. Application variables
// ==========================================

const API_URL = "";

let token = sessionStorage.getItem("token");
let currentUser = null;

let transactions = [];
let upcomingTransactions = [];
let categories = [];

let currentPage = "dashboard";
let currentTransactionType = "expense";

let currentWarningKey = null;
let currentWarningFingerprint = null;

let dashboardChartData = {};
let statisticsChartData = {};

// ==========================================
// 2. Helper functions
// ==========================================

function $(selector) {
  return document.querySelector(selector);
}

function formatAmount(amount) {
  return new Intl.NumberFormat("da-DK", {
    style: "currency",
    currency: "DKK",
    maximumFractionDigits: 2,
  }).format(amount);
}

function getToday() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getSelectedMonth() {
  return getToday().slice(0, 7);
}

function getErrorMessage(message) {
  const translations = {
    "Invalid email or password.": "Forkert e-mail eller adgangskode.",
    "Please enter a valid email address.": "Indtast en gyldig e-mailadresse.",
    "Password must contain at least 8 characters.":
      "Adgangskoden skal indeholde mindst 8 tegn.",
    "An account with this email already exists.":
      "Der findes allerede en bruger med denne e-mail.",
    "Authentication required.": "Du skal være logget ind.",
    "Invalid session.": "Din session er ugyldig. Log ind igen.",
    "User not found.": "Brugeren blev ikke fundet.",
    "Transaction not found.": "Transaktionen blev ikke fundet.",
    "Category not found.": "Kategorien blev ikke fundet.",
    "Transaction name is required.": "Indtast et navn på posten.",
    "Amount must be a positive number.": "Beløbet skal være større end 0.",
    "Invalid transaction type.": "Vælg en gyldig type.",
    "A category is required.": "Vælg en kategori.",
    "A valid transaction date is required.": "Vælg en gyldig dato.",
    "Invalid transaction status.": "Vælg en gyldig posttype.",
    "Invalid recurrence frequency.": "Vælg en gyldig gentagelse.",
    "Category name is required.": "Indtast et kategorinavn.",
    "Invalid category type.": "Vælg en gyldig kategoritype.",
    "This category already exists.": "Kategorien findes allerede.",
    "Default categories cannot be deleted.":
      "Standardkategorier kan ikke slettes.",
    "This category is used by existing transactions.":
      "Kategorien bruges af eksisterende poster.",
    "Invalid JSON.": "Der opstod en fejl ved læsning af data.",
    "Request body is too large.": "Forespørgslen er for stor.",
  };

  return translations[message] || message || "Der opstod en ukendt fejl.";
}

// ==========================================
// 3. API requests
// ==========================================

async function apiRequest(endpoint, options = {}) {
  const headers = {
    ...options.headers,
  };

  if (options.body) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Serveren returnerede et ugyldigt svar.");
  }

  if (!response.ok) {
    throw new Error(getErrorMessage(result.error));
  }

  return result;
}

// ==========================================
// 4. Authentication
// ==========================================

function showMessage(selector, message) {
  $(selector).textContent = message;
}

$("#show-register").addEventListener("click", () => {
  $("#login-form").classList.add("hidden");
  $("#register-form").classList.remove("hidden");

  showMessage("#login-message", "");
  showMessage("#register-message", "");
});

$("#show-login").addEventListener("click", () => {
  $("#register-form").classList.add("hidden");
  $("#login-form").classList.remove("hidden");

  showMessage("#register-message", "");
  showMessage("#login-message", "");
});

$("#login-form").addEventListener("submit", login);
$("#register-form").addEventListener("submit", register);

async function login(event) {
  event.preventDefault();

  showMessage("#login-message", "");

  const email = $("#login-email").value;
  const password = $("#login-password").value;

  try {
    const result = await apiRequest("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    token = result.token;
    sessionStorage.setItem("token", token);

    currentUser = result.user;

    $("#login-form").reset();

    await startApplication();
  } catch (error) {
    showMessage("#login-message", error.message);
  }
}

async function register(event) {
  event.preventDefault();

  showMessage("#register-message", "");

  const email = $("#register-email").value;
  const password = $("#register-password").value;
  const confirmPassword = $("#confirm-password").value;

  if (password !== confirmPassword) {
    showMessage("#register-message", "Adgangskoderne er ikke ens.");
    return;
  }

  try {
    const result = await apiRequest("/api/register", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    token = result.token;

    if (token) {
      try {
        await apiRequest("/api/logout", {
          method: "POST",
        });
      } catch (error) {
        console.error("Logout fejl:", error.message);
      }
    }

    token = null;
    currentUser = null;

    sessionStorage.removeItem("token");

    $("#register-form").reset();
    $("#login-form").reset();

    $("#register-form").classList.add("hidden");
    $("#login-form").classList.remove("hidden");

    $("#login-email").value = email;

    showMessage("#login-message", "");
  } catch (error) {
    showMessage("#register-message", error.message);
  }
}

$("#logout-button").addEventListener("click", logout);

async function logout() {
  try {
    await apiRequest("/api/logout", {
      method: "POST",
    });
  } catch (error) {
    console.error("Logout fejl:", error.message);
  }

  token = null;
  currentUser = null;

  sessionStorage.removeItem("token");

  $("#app-section").classList.add("hidden");
  $("#auth-section").classList.remove("hidden");

  $("#login-form").reset();
  $("#register-form").reset();

  $("#register-form").classList.add("hidden");
  $("#login-form").classList.remove("hidden");

  showMessage("#login-message", "");
  showMessage("#register-message", "");
}

// ==========================================
// 5. Start application
// ==========================================

async function startApplication() {
  try {
    if (!currentUser) {
      const result = await apiRequest("/api/me");
      currentUser = result.user;
    }

    $("#auth-section").classList.add("hidden");
    $("#app-section").classList.remove("hidden");

    await loadCategories();
    await loadTransactions();

    showPage("dashboard");
  } catch (error) {
    console.error("Start fejl:", error.message);

    token = null;
    currentUser = null;

    sessionStorage.removeItem("token");

    $("#app-section").classList.add("hidden");
    $("#auth-section").classList.remove("hidden");

    $("#register-form").classList.add("hidden");
    $("#login-form").classList.remove("hidden");

    showMessage("#login-message", error.message);
  }
}

// ==========================================
// 6. Navigation
// ==========================================

document.querySelectorAll("[data-page]").forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

async function showPage(page) {
  currentPage = page;

  document.querySelectorAll(".page").forEach((section) => {
    section.classList.add("hidden");
  });

  const selectedPage = $(`#${page}-page`);

  if (!selectedPage) {
    return;
  }

  selectedPage.classList.remove("hidden");

  document.querySelectorAll("[data-page]").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  if (page === "dashboard") {
    await loadDashboard();
  }

  if (page === "income") {
    displayTransactions();
  }

  if (page === "expenses") {
    displayTransactions();
  }

  if (page === "upcoming") {
    displayUpcomingTransactions();
  }

  if (page === "statistics") {
    if (!$("#statistics-month").value) {
      $("#statistics-month").value = getSelectedMonth();
    }

    await loadStatistics();
  }
}

// ==========================================
// 7. Categories
// ==========================================

async function loadCategories() {
  const result = await apiRequest("/api/categories");

  categories = result.categories;

  updateCategorySelect();
}

function updateCategorySelect() {
  const select = $("#transaction-category");
  const previousValue = select.value;

  select.innerHTML = "";

  const filteredCategories = categories.filter(
    (category) => category.type === currentTransactionType,
  );

  filteredCategories.forEach((category) => {
    const option = document.createElement("option");

    option.value = category.name;
    option.textContent = category.name;

    select.appendChild(option);
  });

  if (filteredCategories.some((category) => category.name === previousValue)) {
    select.value = previousValue;
  }
}

$("#add-category-button").addEventListener("click", () => {
  $("#category-name").value = "";
  $("#category-message").textContent = "";

  $("#category-type").value = currentTransactionType;

  $("#category-modal").classList.remove("hidden");
});

$("#category-form").addEventListener("submit", createCategory);

$("#cancel-category").addEventListener("click", () => {
  $("#category-modal").classList.add("hidden");
});

async function createCategory(event) {
  event.preventDefault();

  showMessage("#category-message", "");

  const name = $("#category-name").value;
  const type = $("#category-type").value;

  try {
    const result = await apiRequest("/api/categories", {
      method: "POST",
      body: JSON.stringify({ name, type }),
    });

    await loadCategories();

    currentTransactionType = type;
    updateCategorySelect();

    $("#transaction-category").value = result.category.name;

    $("#category-form").reset();
    $("#category-modal").classList.add("hidden");
  } catch (error) {
    showMessage("#category-message", error.message);
  }
}

// ==========================================
// 8. Transactions
// ==========================================

async function loadTransactions() {
  const result = await apiRequest("/api/transactions");

  transactions = result.transactions;

  displayTransactions();

  await loadUpcomingTransactions();
}

async function loadUpcomingTransactions() {
  const today = getToday();
  const [currentYear, currentMonth] = today.split("-").map(Number);

  const monthRequests = [];

  const lastVisibleDate = new Date(currentYear, currentMonth + 11, 0);

  const lastVisibleMonth = `${lastVisibleDate.getFullYear()}-${String(
    lastVisibleDate.getMonth() + 1,
  ).padStart(2, "0")}-${String(lastVisibleDate.getDate()).padStart(2, "0")}`;

  // Load the current month and the next 11 months.
  for (let i = 0; i < 12; i++) {
    const date = new Date(currentYear, currentMonth - 1 + i, 1);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const monthKey = `${year}-${month}`;

    monthRequests.push(apiRequest(`/api/transactions?month=${monthKey}`));
  }

  const results = await Promise.all(monthRequests);

  const monthlyOccurrences = results.flatMap((result) => result.transactions);

  const laterOneTimeTransactions = transactions.filter(
    (transaction) =>
      transaction.status === "planned" &&
      transaction.recurrence === "none" &&
      transaction.date > lastVisibleMonth,
  );

  const allUpcoming = [...monthlyOccurrences, ...laterOneTimeTransactions];

  const uniqueOccurrences = new Map();

  allUpcoming.forEach((transaction) => {
    if (transaction.status === "planned" && transaction.date >= today) {
      uniqueOccurrences.set(
        `${transaction.id}-${transaction.date}`,
        transaction,
      );
    }
  });

  upcomingTransactions = [...uniqueOccurrences.values()].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  displayUpcomingTransactions();
}

$("#add-income-button").addEventListener("click", () => {
  openTransactionModal("income");
});

$("#add-expense-button").addEventListener("click", () => {
  openTransactionModal("expense");
});

function openTransactionModal(type, transaction = null) {
  currentTransactionType = type;

  // Edit the original recurring transaction.
  const transactionToEdit = transaction
    ? transactions.find((item) => item.id === transaction.id) || transaction
    : null;

  $("#transaction-form").reset();
  $("#transaction-message").textContent = "";

  $("#transaction-id").value = transactionToEdit ? transactionToEdit.id : "";

  $("#transaction-type").value = type;

  $("#transaction-modal-title").textContent = transactionToEdit
    ? transactionToEdit.recurrence !== "none"
      ? "Rediger fast post"
      : "Rediger post"
    : type === "income"
      ? "Tilføj indkomst"
      : "Tilføj udgift";

  $("#transaction-name").value = transactionToEdit
    ? transactionToEdit.name
    : "";

  $("#transaction-amount").value = transactionToEdit
    ? transactionToEdit.amount
    : "";

  $("#transaction-date").value = transactionToEdit
    ? transactionToEdit.date
    : getToday();

  $("#transaction-status").value = transactionToEdit
    ? transactionToEdit.status
    : "actual";

  $("#transaction-recurrence").value = transactionToEdit
    ? transactionToEdit.recurrence
    : "none";

  updateCategorySelect();

  if (transactionToEdit) {
    $("#transaction-category").value = transactionToEdit.category;
  }

  $("#transaction-modal").classList.remove("hidden");
}

$("#cancel-transaction").addEventListener("click", () => {
  $("#transaction-modal").classList.add("hidden");
});

$("#transaction-form").addEventListener("submit", saveTransaction);

async function saveTransaction(event) {
  event.preventDefault();

  showMessage("#transaction-message", "");

  const id = $("#transaction-id").value;
  const name = $("#transaction-name").value.trim();

  const amountInput = $("#transaction-amount")
    .value.trim()
    .replace(/\s/g, "")
    .replace(",", ".");

  const amount = Number(amountInput);

  const type = $("#transaction-type").value;
  const category = $("#transaction-category").value;
  const date = $("#transaction-date").value;
  const status = $("#transaction-status").value;
  const recurrence = $("#transaction-recurrence").value;

  if (!Number.isFinite(amount) || amount <= 0) {
    showMessage("#transaction-message", "Indtast et gyldigt beløb.");
    return;
  }

  const transaction = {
    name,
    amount,
    type,
    category,
    date,
    status,
    recurrence,
  };

  try {
    if (id) {
      await apiRequest(`/api/transactions/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(transaction),
      });
    } else {
      await apiRequest("/api/transactions", {
        method: "POST",
        body: JSON.stringify(transaction),
      });
    }

    $("#transaction-modal").classList.add("hidden");

    await loadTransactions();
    await loadDashboard();

    if (currentPage === "statistics") {
      await loadStatistics();
    }

    await checkBudgetWarning();
  } catch (error) {
    showMessage("#transaction-message", error.message);
  }
}

async function deleteTransaction(id) {
  const transaction = transactions.find((item) => item.id === id);

  const confirmationMessage =
    transaction && transaction.recurrence !== "none"
      ? "Vil du slette denne faste post og alle dens gentagelser?"
      : "Vil du slette denne post?";

  const confirmed = confirm(confirmationMessage);

  if (!confirmed) {
    return;
  }

  try {
    await apiRequest(`/api/transactions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });

    await loadTransactions();
    await loadDashboard();

    if (currentPage === "statistics") {
      await loadStatistics();
    }

    await checkBudgetWarning();
  } catch (error) {
    alert(error.message);
  }
}

// ==========================================
// 9. Display transactions
// ==========================================

function createTransactionElement(transaction, isUpcoming = false) {
  const article = document.createElement("article");
  article.className = `transaction-item ${transaction.type}`;

  const details = document.createElement("div");
  details.className = "transaction-details";

  const name = document.createElement("strong");
  name.textContent = transaction.name;

  const category = document.createElement("span");
  category.textContent = transaction.category;

  const date = document.createElement("span");
  date.className = "transaction-date";
  date.textContent = transaction.date;

  const status = document.createElement("span");
  status.className = "transaction-date";

  status.textContent =
    transaction.status === "planned" ? "Planlagt" : "Faktisk";

  const amount = document.createElement("span");
  amount.className = "transaction-amount";
  amount.textContent = formatAmount(transaction.amount);

  details.append(name, category, date, status);

  if (transaction.recurrence !== "none") {
    const recurrence = document.createElement("span");
    recurrence.className = "transaction-date";

    const recurrenceLabels = {
      weekly: "Gentages ugentligt",
      monthly: "Gentages månedligt",
      yearly: "Gentages årligt",
    };

    recurrence.textContent = recurrenceLabels[transaction.recurrence];

    details.appendChild(recurrence);
  }

  const actions = document.createElement("div");
  actions.className = "transaction-actions";

  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "edit-button";
  editButton.textContent = "Rediger";

  editButton.addEventListener("click", () => {
    openTransactionModal(transaction.type, transaction);
  });

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete-button";
  deleteButton.textContent = "Slet";

  deleteButton.addEventListener("click", () => {
    deleteTransaction(transaction.id);
  });

  if (isUpcoming) {
    const actualButton = document.createElement("button");

    actualButton.type = "button";
    actualButton.className = "edit-button";
    actualButton.textContent = "Markér som faktisk";

    actualButton.addEventListener("click", async () => {
      try {
        const recurring = transaction.recurrence !== "none";

        const endpoint =
          `/api/transactions/${encodeURIComponent(transaction.id)}` +
          (recurring ? "/occurrence" : "");

        const body = recurring
          ? {
              date: transaction.date,
              status: "actual",
            }
          : {
              status: "actual",
            };

        await apiRequest(endpoint, {
          method: "PUT",
          body: JSON.stringify(body),
        });

        await loadTransactions();
        await loadDashboard();
      } catch (error) {
        alert(error.message);
      }
    });

    actions.append(actualButton);
  }

  actions.append(editButton, deleteButton);

  article.append(details, amount, actions);

  return article;
}

function displayTransactions() {
  const incomeList = $("#income-list");
  const expenseList = $("#expense-list");

  incomeList.innerHTML = "";
  expenseList.innerHTML = "";

  const incomeTransactions = transactions.filter(
    (transaction) => transaction.type === "income",
  );

  const expenseTransactions = transactions.filter(
    (transaction) => transaction.type === "expense",
  );

  if (incomeTransactions.length === 0) {
    incomeList.textContent = "Ingen indkomster endnu.";
  } else {
    incomeTransactions.forEach((transaction) => {
      incomeList.appendChild(createTransactionElement(transaction));
    });
  }

  if (expenseTransactions.length === 0) {
    expenseList.textContent = "Ingen udgifter endnu.";
  } else {
    expenseTransactions.forEach((transaction) => {
      expenseList.appendChild(createTransactionElement(transaction));
    });
  }
}

function displayUpcomingTransactions() {
  const incomeList = $("#upcoming-income-list");
  const expenseList = $("#upcoming-expense-list");

  incomeList.innerHTML = "";
  expenseList.innerHTML = "";

  const upcomingIncome = upcomingTransactions.filter(
    (transaction) => transaction.type === "income",
  );

  const upcomingExpenses = upcomingTransactions.filter(
    (transaction) => transaction.type === "expense",
  );

  upcomingIncome.sort((a, b) => a.date.localeCompare(b.date));
  upcomingExpenses.sort((a, b) => a.date.localeCompare(b.date));

  if (upcomingIncome.length === 0) {
    incomeList.textContent = "Ingen kommende indkomster.";
  } else {
    upcomingIncome.forEach((transaction) => {
      incomeList.appendChild(createTransactionElement(transaction, true));
    });
  }

  if (upcomingExpenses.length === 0) {
    expenseList.textContent = "Ingen kommende udgifter.";
  } else {
    upcomingExpenses.forEach((transaction) => {
      expenseList.appendChild(createTransactionElement(transaction, true));
    });
  }
}

// ==========================================
// 10. Dashboard
// ==========================================

async function loadDashboard() {
  const month = getSelectedMonth();

  try {
    const result = await apiRequest(`/api/budget?month=${month}`);

    const summary = result.summary;

    $("#dashboard-income").textContent = formatAmount(summary.actualIncome);

    $("#dashboard-expenses").textContent = formatAmount(summary.actualExpenses);

    const balance = $("#dashboard-balance");

    balance.textContent = formatAmount(summary.actualBalance);

    balance.classList.remove("positive", "negative");

    if (summary.actualBalance > 0) {
      balance.classList.add("positive");
    } else if (summary.actualBalance < 0) {
      balance.classList.add("negative");
    }

    const categoryResult = await apiRequest(`/api/budget/chart?month=${month}`);

    dashboardChartData = categoryResult.chart;

    drawCategoryChart(
      $("#dashboard-chart-canvas"),
      dashboardChartData,
      $("#dashboard-chart-message"),
    );

    await checkBudgetWarning();
  } catch (error) {
    console.error("Dashboard fejl:", error.message);
  }
}

// ==========================================
// 11. Statistics
// ==========================================

$("#statistics-month").addEventListener("change", loadStatistics);

async function loadStatistics() {
  const month = $("#statistics-month").value;

  if (!month) {
    return;
  }

  try {
    const result = await apiRequest(`/api/budget?month=${month}`);

    const summary = result.summary;

    const content = $("#statistics-content");
    content.innerHTML = "";

    function addHeading(title) {
      const heading = document.createElement("h3");
      heading.textContent = title;
      content.appendChild(heading);
    }

    function addRows(rows) {
      rows.forEach(([label, amount, color]) => {
        const paragraph = document.createElement("p");

        const labelElement = document.createElement("span");
        labelElement.textContent = label;

        const amountElement = document.createElement("strong");
        amountElement.textContent = formatAmount(amount);

        if (color) {
          amountElement.classList.add(color);
        }

        paragraph.append(labelElement, amountElement);
        content.appendChild(paragraph);
      });
    }

    function getBalanceColor(amount) {
      if (amount > 0) {
        return "positive";
      }

      if (amount < 0) {
        return "negative";
      }

      return "";
    }

    addHeading("Faktisk økonomi");

    addRows([
      ["Faktisk indkomst", summary.actualIncome, "positive"],
      ["Faktiske udgifter", summary.actualExpenses, "negative"],
      [
        "Til rådighed",
        summary.actualBalance,
        getBalanceColor(summary.actualBalance),
      ],
    ]);

    content.appendChild(document.createElement("hr"));

    addHeading("Planlagt økonomi");

    addRows([
      ["Planlagt indkomst", summary.plannedIncome, "positive"],
      ["Planlagte udgifter", summary.plannedExpenses, "negative"],
      [
        "Planlagt saldo",
        summary.plannedBalance,
        getBalanceColor(summary.plannedBalance),
      ],
    ]);

    content.appendChild(document.createElement("hr"));

    addHeading("Samlet økonomi");

    addRows([
      ["Samlede indkomster", summary.totalIncome, "positive"],
      ["Samlede udgifter", summary.totalExpenses, "negative"],
      [
        "Forventet saldo",
        summary.expectedBalance,
        getBalanceColor(summary.expectedBalance),
      ],
    ]);

    const categoryResult = await apiRequest(`/api/budget/chart?month=${month}`);

    statisticsChartData = categoryResult.chart;

    drawCategoryChart(
      $("#statistics-chart-canvas"),
      statisticsChartData,
      $("#statistics-chart-message"),
    );
  } catch (error) {
    $("#statistics-content").textContent = error.message;
  }
}

// ==========================================
// 12. Canvas chart
// ==========================================

function drawCategoryChart(canvas, categoryTotals, messageElement) {
  const context = canvas.getContext("2d");

  const groups = [
    ["actualIncome", "Faktisk", "#2E9D72"],
    ["actualExpenses", "Faktisk", "#D9534F"],
    ["plannedIncome", "Planlagt", "#2E9D72"],
    ["plannedExpenses", "Planlagt", "#D9534F"],
  ];

  const entries = groups.flatMap(([key, status, color]) =>
    Object.entries(categoryTotals[key] || {}).map(([category, amount]) => [
      category,
      amount,
      color,
      status,
    ]),
  );

  context.clearRect(0, 0, canvas.width, canvas.height);

  const chartSection = canvas.closest("[data-chart-section]");

  chartSection.classList.toggle("hidden", entries.length === 0);

  if (entries.length === 0) {
    messageElement.textContent = "";
    return;
  }

  canvas.style.display = "block";
  messageElement.textContent = "";

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  if (width === 0 || height === 0) {
    return;
  }

  const pixelRatio = window.devicePixelRatio || 1;

  canvas.width = width * pixelRatio;
  canvas.height = height * pixelRatio;

  context.scale(pixelRatio, pixelRatio);

  const padding = {
    top: 20,
    right: 20,
    bottom: 95,
    left: 65,
  };

  const chartWidth = width - padding.left - padding.right;

  const chartHeight = height - padding.top - padding.bottom;

  const maximum = Math.max(...entries.map((entry) => entry[1]));

  const roundedMaximum = Math.ceil(maximum / 100) * 100 || maximum;

  const barGap = 4;

  const barWidth = Math.min(
    60,
    Math.max(1, chartWidth / entries.length - barGap),
  );

  // Draw horizontal grid lines and values.
  context.font = "11px Arial";
  context.textAlign = "right";
  context.textBaseline = "middle";

  for (let i = 0; i <= 4; i++) {
    const value = roundedMaximum * (i / 4);

    const y = padding.top + chartHeight - (chartHeight * i) / 4;

    context.beginPath();

    context.strokeStyle = "#E2E8F0";
    context.lineWidth = 1;

    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);

    context.stroke();

    context.fillStyle = "#64748B";

    context.fillText(
      Math.round(value).toLocaleString("da-DK"),
      padding.left - 10,
      y,
    );
  }

  // Draw the bars.
  entries.forEach(([category, amount, color, status], index) => {
    const availableWidth = chartWidth / entries.length;

    const x =
      padding.left + index * availableWidth + (availableWidth - barWidth) / 2;

    const barHeight = (amount / roundedMaximum) * chartHeight;

    const y = padding.top + chartHeight - barHeight;

    context.fillStyle = color;

    context.globalAlpha = status === "Planlagt" ? 0.45 : 1;

    context.fillRect(x, y, barWidth, barHeight);

    context.globalAlpha = 1;

    // Draw the amount above each bar.
    context.fillStyle = "#172B4D";
    context.font = "11px Arial";
    context.textAlign = "center";
    context.textBaseline = "bottom";

    context.fillText(
      Math.round(amount).toLocaleString("da-DK"),
      x + barWidth / 2,
      y - 5,
    );

    // Draw the category name below each bar.
    context.save();

    context.translate(x + barWidth / 2, padding.top + chartHeight + 12);

    context.rotate(-Math.PI / 5);

    context.fillStyle = "#64748B";
    context.font = "11px Arial";
    context.textAlign = "right";
    context.textBaseline = "middle";

    context.fillText(`${category} (${status})`, 0, 0, 120);

    context.restore();
  });
}

// ==========================================
// 13. Budget warning
// ==========================================

async function checkBudgetWarning() {
  if (!currentUser) {
    return;
  }

  const month = getSelectedMonth();

  try {
    const result = await apiRequest(`/api/budget?month=${month}`);

    const summary = result.summary;

    const warningKey = `budgetWarning-${currentUser.id}-${month}`;

    if (!summary.warning) {
      $("#warning-modal").classList.add("hidden");

      localStorage.removeItem(warningKey);

      currentWarningKey = null;
      currentWarningFingerprint = null;

      return;
    }

    currentWarningKey = warningKey;

    currentWarningFingerprint = JSON.stringify({
      income: summary.totalIncome,
      expenses: summary.totalExpenses,
    });

    const previouslyDismissed = localStorage.getItem(currentWarningKey);

    if (previouslyDismissed === currentWarningFingerprint) {
      $("#warning-modal").classList.add("hidden");
      return;
    }

    $("#warning-message").textContent =
      `Dine samlede udgifter overstiger dine samlede indkomster med ${formatAmount(
        -summary.expectedBalance,
      )}.`;

    $("#warning-modal").classList.remove("hidden");
  } catch (error) {
    console.error("Budgetadvarsel fejl:", error.message);
  }
}

function dismissBudgetWarning() {
  if (currentWarningKey && currentWarningFingerprint) {
    localStorage.setItem(currentWarningKey, currentWarningFingerprint);
  }

  $("#warning-modal").classList.add("hidden");
}

$("#warning-cancel").addEventListener("click", dismissBudgetWarning);

$("#warning-continue").addEventListener("click", dismissBudgetWarning);

// ==========================================
// 14. Canvas resizing
// ==========================================

window.addEventListener("resize", () => {
  if (!$("#app-section").classList.contains("hidden")) {
    const dashboardCanvas = $("#dashboard-chart-canvas");

    if (!$("#dashboard-page").classList.contains("hidden")) {
      drawCategoryChart(
        dashboardCanvas,
        dashboardChartData,
        $("#dashboard-chart-message"),
      );
    }

    if (!$("#statistics-page").classList.contains("hidden")) {
      drawCategoryChart(
        $("#statistics-chart-canvas"),
        statisticsChartData,
        $("#statistics-chart-message"),
      );
    }
  }
});

// ==========================================
// 15. Start when page loads
// ==========================================

if (token) {
  startApplication();
}
