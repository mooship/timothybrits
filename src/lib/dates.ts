const DATE_LOCALE = "en-ZA";

/**
Formats a date as a full day/month/year string, e.g. "15 March 2024".
*/
export function formatDate(date: Date): string {
  return date.toLocaleDateString(DATE_LOCALE, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
Formats a date as a month/year string, e.g. "March 2024".
*/
export function formatMonthYear(date: Date): string {
  return date.toLocaleDateString(DATE_LOCALE, {
    year: "numeric",
    month: "long",
  });
}
