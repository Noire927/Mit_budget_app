import { state } from "./state.js";
import { $, showMessage } from "./utils.js";
import { apiRequest } from "./api.js";
import { loadCategories } from "./categories.js";
import { loadTransactions } from "./transactions.js";
import { showPage } from "./navigation.js";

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

export async function login(event) {
  event.preventDefault();

  showMessage("#login-message", "");

  const email = $("#login-email").value;
  const password = $("#login-password").value;

  try {
    const result = await apiRequest("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    state.token = result.token;
    sessionStorage.setItem("token", state.token);

    state.currentUser = result.user;

    $("#login-form").reset();

    await startApplication();
  } catch (error) {
    showMessage("#login-message", error.message);
  }
}

export async function register(event) {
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

    state.token = result.token;

    if (state.token) {
      try {
        await apiRequest("/api/logout", {
          method: "POST",
        });
      } catch (error) {
        console.error("Logout fejl:", error.message);
      }
    }

    state.token = null;
    state.currentUser = null;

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

export async function logout() {
  try {
    await apiRequest("/api/logout", {
      method: "POST",
    });
  } catch (error) {
    console.error("Logout fejl:", error.message);
  }

  state.token = null;
  state.currentUser = null;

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


export async function startApplication() {
  try {
    if (!state.currentUser) {
      const result = await apiRequest("/api/me");
      state.currentUser = result.user;
    }

    $("#auth-section").classList.add("hidden");
    $("#app-section").classList.remove("hidden");

    await loadCategories();
    await loadTransactions();

    showPage("dashboard");
  } catch (error) {
    console.error("Start fejl:", error.message);

    state.token = null;
    state.currentUser = null;

    sessionStorage.removeItem("token");

    $("#app-section").classList.add("hidden");
    $("#auth-section").classList.remove("hidden");

    $("#register-form").classList.add("hidden");
    $("#login-form").classList.remove("hidden");

    showMessage("#login-message", error.message);
  }
}
