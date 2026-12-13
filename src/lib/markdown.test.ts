import { describe, expect, it } from "vitest";
import { computeReadingTime, renderMarkdownToHtml } from "./markdown";

function parseHtml(html: string) {
  return new DOMParser().parseFromString(html, "text/html");
}

describe("renderMarkdownToHtml", () => {
  it("wraps plain text in a paragraph", async () => {
    const document = parseHtml(await renderMarkdownToHtml("Hello."));
    expect(document.querySelector("p")?.textContent).toBe("Hello.");
  });

  it("converts bold markdown to a strong element", async () => {
    const document = parseHtml(await renderMarkdownToHtml("**bold**"));
    expect(document.querySelector("strong")?.textContent).toBe("bold");
  });

  it("converts straight double quotes to smart quotes", async () => {
    const document = parseHtml(await renderMarkdownToHtml('"hello"'));
    expect(document.querySelector("p")?.textContent).toBe("“hello”");
  });

  it("returns empty string for empty input", async () => {
    expect(await renderMarkdownToHtml("")).toBe("");
  });

  it("returns empty string for undefined input", async () => {
    expect(await renderMarkdownToHtml()).toBe("");
  });
});

describe("computeReadingTime", () => {
  it("returns a non-empty string for a short body", () => {
    expect(computeReadingTime("Hello world")).toMatch(/\d+ min read/);
  });

  it("returns a non-empty string for a long body", () => {
    const long = "word ".repeat(500);
    expect(computeReadingTime(long)).toMatch(/\d+ min read/);
  });

  it("handles undefined input without throwing", () => {
    expect(() => computeReadingTime()).not.toThrow();
    expect(computeReadingTime()).toMatch(/\d+ min read/);
  });

  it("ignores markdown syntax when counting words", () => {
    const plain = "word ".repeat(40).trim();
    const decorated = "[word](https://example.com) ".repeat(40).trim();
    expect(computeReadingTime(decorated)).toBe(computeReadingTime(plain));
  });
});
