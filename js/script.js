import { state } from "./state.js";
import { startApplication } from "./auth.js";

if (state.token) {
  startApplication();
}
