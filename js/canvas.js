import { state } from "./state.js";
import { $ } from "./utils.js";

export function drawCategoryChart(canvas, categoryTotals, messageElement) {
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


window.addEventListener("resize", () => {
  if (!$("#app-section").classList.contains("hidden")) {
    const dashboardCanvas = $("#dashboard-chart-canvas");

    if (!$("#dashboard-page").classList.contains("hidden")) {
      drawCategoryChart(
        dashboardCanvas,
        state.dashboardChartData,
        $("#dashboard-chart-message"),
      );
    }

    if (!$("#statistics-page").classList.contains("hidden")) {
      drawCategoryChart(
        $("#statistics-chart-canvas"),
        state.statisticsChartData,
        $("#statistics-chart-message"),
      );
    }
  }
});
