
export function $(selector) {
  return document.querySelector(selector);
}

export function formatAmount(amount) {
  return new Intl.NumberFormat("da-DK", {
    style: "currency",
    currency: "DKK",
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getToday() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function getSelectedMonth() {
  return getToday().slice(0, 7);
}

export function getErrorMessage(message) {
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


export function showMessage(selector, message) {
  $(selector).textContent = message;
}
