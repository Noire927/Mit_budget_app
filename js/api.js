import { state, API_URL } from "./state.js";
import { getErrorMessage } from "./utils.js";

export async function apiRequest(endpoint, options = {}) {
  const headers = {
    ...options.headers,
  };

  if (options.body) {
    headers["Content-Type"] = "application/json";
  }

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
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
