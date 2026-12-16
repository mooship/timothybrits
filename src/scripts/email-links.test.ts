import { afterEach, describe, expect, it, vi } from "vitest";
import { revealEmailLinks } from "./email-links";

describe("revealEmailLinks", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("sets a mailto href on every data-email link", () => {
    document.body.innerHTML = `
      <a id="one" href="/work#contact" data-email>Email</a>
      <a id="two" href="/work#contact" data-email>Email</a>
    `;

    revealEmailLinks(document);

    expect(document.querySelector("#one")?.getAttribute("href")).toBe(
      "mailto:hello@timothybrits.co.za"
    );
    expect(document.querySelector("#two")?.getAttribute("href")).toBe(
      "mailto:hello@timothybrits.co.za"
    );
  });

  it("keeps the link text unless data-email-text is set", () => {
    document.body.innerHTML = `<a href="/work#contact" data-email>Email</a>`;

    revealEmailLinks(document);

    expect(document.querySelector("a")?.textContent).toBe("Email");
  });

  it("replaces the link text with the address when data-email-text is set", () => {
    document.body.innerHTML = `<a href="/work#contact" data-email data-email-text>Email me (needs JavaScript)</a>`;

    revealEmailLinks(document);

    expect(document.querySelector("a")?.textContent).toBe(
      "hello@timothybrits.co.za"
    );
  });

  it("adds an encoded subject when data-email-subject is set", () => {
    document.body.innerHTML = `<a href="/work#contact" data-email data-email-subject="Re: Cabo Verde, 0-0 & more">Reply by email</a>`;

    revealEmailLinks(document);

    const link = document.querySelector("a");
    expect(link?.getAttribute("href")).toBe(
      "mailto:hello@timothybrits.co.za?subject=Re%3A%20Cabo%20Verde%2C%200-0%20%26%20more"
    );
    expect(link?.textContent).toBe("Reply by email");
  });

  it("leaves other links alone", () => {
    document.body.innerHTML = `<a href="/blog">Writing</a>`;

    revealEmailLinks(document);

    expect(document.querySelector("a")?.getAttribute("href")).toBe("/blog");
  });

  it("reveals copy buttons, copies the address, announces status, and resets the label", async () => {
    vi.useFakeTimers();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue();

    document.body.innerHTML = `
      <button type="button" data-copy-email hidden>Copy</button>
      <span data-copy-status></span>
    `;

    revealEmailLinks(document);

    const button = document.querySelector<HTMLButtonElement>(
      "button[data-copy-email]"
    )!;
    const status = document.querySelector<HTMLElement>("[data-copy-status]")!;

    expect(button.hidden).toBe(false);

    button.click();
    await vi.waitFor(() => {
      expect(button.textContent).toBe("Copied!");
    });

    expect(writeText).toHaveBeenCalledWith("hello@timothybrits.co.za");
    expect(status.textContent).toBe("Copied email address");

    vi.advanceTimersByTime(2000);
    expect(button.textContent).toBe("Copy");
  });

  it("shows Failed when copying rejects and works without a status element", async () => {
    vi.useFakeTimers();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("denied")
    );

    document.body.innerHTML = `<button type="button" data-copy-email hidden>Copy</button>`;

    revealEmailLinks(document);

    const button = document.querySelector<HTMLButtonElement>(
      "button[data-copy-email]"
    )!;

    button.click();
    await vi.waitFor(() => {
      expect(button.textContent).toBe("Failed");
    });

    vi.advanceTimersByTime(2000);
    expect(button.textContent).toBe("Copy");
  });

  it("turns a data-email-copy link into one that copies the address", async () => {
    vi.useFakeTimers();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue();
    document.body.innerHTML = `
      <a href="/work#contact" data-email data-email-copy>Email</a>
      <span data-copy-status></span>
    `;

    revealEmailLinks(document);

    const link = document.querySelector("a") as HTMLAnchorElement;
    const status = document.querySelector("[data-copy-status]") as HTMLElement;
    expect(link.textContent).toBe("Copy email");
    expect(link.getAttribute("href")).toBe("mailto:hello@timothybrits.co.za");

    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    await vi.waitFor(() => {
      expect(link.textContent).toBe("Copied!");
    });
    expect(writeText).toHaveBeenCalledWith("hello@timothybrits.co.za");
    expect(status.textContent).toBe("Copied email address");

    vi.advanceTimersByTime(2000);
    expect(link.textContent).toBe("Copy email");
  });

  it("opens the mail app when copying fails", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("denied")
    );
    const open = vi.fn();
    document.body.innerHTML = `<a href="/work#contact" data-email data-email-copy>Email</a>`;

    revealEmailLinks(document, open);

    const link = document.querySelector("a") as HTMLAnchorElement;
    link.click();
    await vi.waitFor(() => {
      expect(open).toHaveBeenCalledWith("mailto:hello@timothybrits.co.za");
    });
    expect(link.textContent).toBe("Copy email");
  });

  it("copies without a status element on the page", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    document.body.innerHTML = `<a href="/work#contact" data-email data-email-copy>Email</a>`;

    revealEmailLinks(document);

    const link = document.querySelector("a") as HTMLAnchorElement;
    link.click();
    await vi.waitFor(() => {
      expect(link.textContent).toBe("Copied!");
    });
  });

  it("lets a modified click through, so it still opens the mail app", () => {
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    document.body.innerHTML = `<a href="/work#contact" data-email data-email-copy>Email</a>`;

    revealEmailLinks(document);

    const click = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      metaKey: true,
    });
    document.querySelector("a")?.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(writeText).not.toHaveBeenCalled();
  });
});
