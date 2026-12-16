import { describe, expect, it } from "vitest";
import {
  computeReadingTime,
  renderMarkdownToHtml,
  toPlainText,
} from "./markdown";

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

describe("toPlainText", () => {
  it("drops formatting and link syntax, keeping the words", () => {
    expect(toPlainText("I moved to **Zed**, see [Uses](/uses).")).toBe(
      "I moved to Zed, see Uses."
    );
  });

  it("joins paragraphs with a space", () => {
    expect(toPlainText("One.\n\nTwo.")).toBe("One. Two.");
  });

  it("curls quotes as the rendered page does", () => {
    expect(toPlainText('I\'ve said "enough".')).toBe("I’ve said “enough”.");
  });

  it("returns an empty string for no input", () => {
    expect(toPlainText()).toBe("");
  });
});
