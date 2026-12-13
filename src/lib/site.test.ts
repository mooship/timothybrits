import { describe, expect, it } from "vitest";
import { getSiteUrl } from "./site";

describe("getSiteUrl", () => {
  it("strips trailing slash", () => {
    expect(getSiteUrl(new URL("https://example.com/"))).toBe(
      "https://example.com"
    );
  });

  it("leaves a url without a trailing slash unchanged", () => {
    expect(getSiteUrl(new URL("https://example.com"))).toBe(
      "https://example.com"
    );
  });

  it("strips trailing slash from a path url", () => {
    expect(getSiteUrl(new URL("https://example.com/path/"))).toBe(
      "https://example.com/path"
    );
  });

  it("throws when site is undefined", () => {
    expect(() => getSiteUrl()).toThrow("site must be set in astro.config.mjs");
  });
});
