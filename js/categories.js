import { state } from "./state.js";
import { apiRequest } from "./api.js";
import { $, showMessage } from "./utils.js";

export async function loadCategories() {
  const result = await apiRequest("/api/categories");

  state.categories = result.categories;

  updateCategorySelect();
}

export function updateCategorySelect() {
  const select = $("#transaction-category");
  const previousValue = select.value;

  select.innerHTML = "";

  const filteredCategories = state.categories.filter(
    (category) => category.type === state.currentTransactionType,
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

  $("#category-type").value = state.currentTransactionType;

  $("#category-modal").classList.remove("hidden");
});

$("#category-form").addEventListener("submit", createCategory);

$("#cancel-category").addEventListener("click", () => {
  $("#category-modal").classList.add("hidden");
});

export async function createCategory(event) {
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

    state.currentTransactionType = type;
    updateCategorySelect();

    $("#transaction-category").value = result.category.name;

    $("#category-form").reset();
    $("#category-modal").classList.add("hidden");
  } catch (error) {
    showMessage("#category-message", error.message);
  }
}
