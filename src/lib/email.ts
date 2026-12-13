const EMAIL_USER = "hello";
const EMAIL_DOMAIN = "timothybrits.co.za";
const RESET_DELAY_MS = 2000;
const COPY_LABEL = "Copy email";

/**
Builds the contact address at runtime from two parts, so the literal address
never appears in the page source, the markdown or the HTML that plain
scrapers read.
*/
export function getEmailAddress(): string {
  return `${EMAIL_USER}@${EMAIL_DOMAIN}`;
}

/**
Fills in every `a[data-email]` under `root` with a `mailto:` link. Links that
also carry `data-email-text` show the address as their text. A link with
`data-email-copy` reads "Copy email" and copies the address on a plain tap,
announcing it in `[data-copy-status]`; if copying fails it opens the mail app
with `open`, and a modified click (a new tab, say) is left to the browser.
Every `button[data-copy-email]` is shown and copies the address too. Without
JavaScript the link keeps its fallback href and spelled-out text and the copy
button stays hidden, so the usable address is never in the served HTML.
*/
export function revealEmailLinks(
  root: ParentNode,
  open: (href: string) => void = window.location.assign.bind(window.location)
): void {
  const address = getEmailAddress();
  for (const link of root.querySelectorAll<HTMLAnchorElement>(
    "a[data-email]"
  )) {
    link.href = `mailto:${address}`;
    if (link.dataset.emailText !== undefined) {
      link.textContent = address;
    }
    if (link.dataset.emailCopy === undefined) continue;
    link.textContent = COPY_LABEL;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    link.addEventListener("click", async (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      clearTimeout(resetTimer);
      try {
        await navigator.clipboard.writeText(address);
      } catch {
        open(link.href);
        return;
      }
      link.textContent = "Copied!";
      const status = root.querySelector<HTMLElement>("[data-copy-status]");
      if (status) status.textContent = "Copied email address";
      resetTimer = setTimeout(() => {
        link.textContent = COPY_LABEL;
      }, RESET_DELAY_MS);
    });
  }

  for (const button of root.querySelectorAll<HTMLButtonElement>(
    "button[data-copy-email]"
  )) {
    button.hidden = false;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;

    button.addEventListener("click", async () => {
      clearTimeout(resetTimer);
      let label = "Copied!";
      let announcement = "Copied email address";
      try {
        await navigator.clipboard.writeText(address);
      } catch {
        label = "Failed";
        announcement = "Failed to copy email address";
      }
      button.textContent = label;
      const status = root.querySelector<HTMLElement>("[data-copy-status]");
      if (status) {
        status.textContent = announcement;
      }
      resetTimer = setTimeout(() => {
        button.textContent = "Copy";
      }, RESET_DELAY_MS);
    });
  }
}
