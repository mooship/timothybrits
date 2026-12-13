const RESET_DELAY_MS = 2000;

const resetTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

/**
Shows a message on a button for two seconds, then restores its label, and
announces the message through the footer's status region.
*/
export function flash(button: HTMLElement, message: string, original: string) {
  clearTimeout(resetTimers.get(button));
  button.textContent = message;
  const status = document.querySelector("[data-copy-status]");
  if (status) {
    // Setting the same text again ("Copied!" twice) is not announced, so clear
    // the region first and fill it on the next tick.
    status.textContent = "";
    setTimeout(() => {
      status.textContent = message;
    }, 0);
  }
  resetTimers.set(
    button,
    setTimeout(() => {
      button.textContent = original;
    }, RESET_DELAY_MS)
  );
}
