import { state } from "./state.js";
import { $, getSelectedMonth } from "./utils.js";
import { loadDashboard, loadStatistics } from "./budget.js";
import { displayTransactions, displayUpcomingTransactions } from "./transactions.js";

document.querySelectorAll("[data-page]").forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

export async function showPage(page) {
  state.currentPage = page;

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
