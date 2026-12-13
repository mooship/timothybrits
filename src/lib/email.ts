const EMAIL_USER = "hello";
const EMAIL_DOMAIN = "timothybrits.co.za";

/**
Builds the contact address at runtime from two parts, so the literal address
never appears in the page source, the markdown or the HTML that plain
scrapers read.
*/
export function getEmailAddress(): string {
  return `${EMAIL_USER}@${EMAIL_DOMAIN}`;
}
