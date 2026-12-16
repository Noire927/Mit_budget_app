import { state } from "./state.js";
import { apiRequest } from "./api.js";
import { getToday, $, showMessage, formatAmount } from "./utils.js";
import { updateCategorySelect } from "./categories.js";
import { loadDashboard, loadStatistics } from "./budget.js";

async function refreshTransactions() {
  await loadTransactions();
  await loadDashboard();
  if (state.currentPage === "statistics") {
    await loadStatistics();
  }
}

export async function loadTransactions() {
  const result = await apiRequest("/api/transactions");

  state.transactions = result.transactions;

  displayTransactions();

  await loadUpcomingTransactions();
}

export async function loadUpcomingTransactions() {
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

  const laterOneTimeTransactions = state.transactions.filter(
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

  state.upcomingTransactions = [...uniqueOccurrences.values()].sort((a, b) =>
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

export function openTransactionModal(type, transaction = null) {
  state.currentTransactionType = type;

  // Edit the original recurring transaction.
  const transactionToEdit = transaction
    ? state.transactions.find((item) => item.id === transaction.id) || transaction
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

export async function saveTransaction(event) {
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

    await refreshTransactions();
  } catch (error) {
    showMessage("#transaction-message", error.message);
  }
}

export async function deleteTransaction(id) {
  const transaction = state.transactions.find((item) => item.id === id);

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

    await refreshTransactions();
  } catch (error) {
    alert(error.message);
  }
}


export function createTransactionElement(transaction, isUpcoming = false) {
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

export function displayTransactions() {
  const incomeList = $("#income-list");
  const expenseList = $("#expense-list");

  incomeList.innerHTML = "";
  expenseList.innerHTML = "";

  const incomeTransactions = state.transactions.filter(
    (transaction) => transaction.type === "income",
  );

  const expenseTransactions = state.transactions.filter(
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

export function displayUpcomingTransactions() {
  const incomeList = $("#upcoming-income-list");
  const expenseList = $("#upcoming-expense-list");

  incomeList.innerHTML = "";
  expenseList.innerHTML = "";

  const upcomingIncome = state.upcomingTransactions.filter(
    (transaction) => transaction.type === "income",
  );

  const upcomingExpenses = state.upcomingTransactions.filter(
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
