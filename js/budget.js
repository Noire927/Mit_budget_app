import { state } from "./state.js";
import { getSelectedMonth, $, formatAmount } from "./utils.js";
import { apiRequest } from "./api.js";
import { drawCategoryChart } from "./canvas.js";

export async function loadDashboard() {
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

    state.dashboardChartData = categoryResult.chart;

    drawCategoryChart(
      $("#dashboard-chart-canvas"),
      state.dashboardChartData,
      $("#dashboard-chart-message"),
    );

    checkBudgetWarning(summary, month);
  } catch (error) {
    console.error("Dashboard fejl:", error.message);
  }
}


$("#statistics-month").addEventListener("change", loadStatistics);

export async function loadStatistics() {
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

    state.statisticsChartData = categoryResult.chart;

    drawCategoryChart(
      $("#statistics-chart-canvas"),
      state.statisticsChartData,
      $("#statistics-chart-message"),
    );
  } catch (error) {
    $("#statistics-content").textContent = error.message;
  }
}


function checkBudgetWarning(summary, month) {
  if (!state.currentUser) {
    return;
  }

  try {
    const warningKey = `budgetWarning-${state.currentUser.id}-${month}`;

    if (!summary.warning) {
      $("#warning-modal").classList.add("hidden");

      localStorage.removeItem(warningKey);

      state.currentWarningKey = null;
      state.currentWarningFingerprint = null;

      return;
    }

    state.currentWarningKey = warningKey;

    state.currentWarningFingerprint = JSON.stringify({
      income: summary.totalIncome,
      expenses: summary.totalExpenses,
    });

    const previouslyDismissed = localStorage.getItem(state.currentWarningKey);

    if (previouslyDismissed === state.currentWarningFingerprint) {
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

export function dismissBudgetWarning() {
  if (state.currentWarningKey && state.currentWarningFingerprint) {
    localStorage.setItem(state.currentWarningKey, state.currentWarningFingerprint);
  }

  $("#warning-modal").classList.add("hidden");
}

$("#warning-cancel").addEventListener("click", dismissBudgetWarning);

$("#warning-continue").addEventListener("click", dismissBudgetWarning);
