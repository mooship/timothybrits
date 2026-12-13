import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "../styles/tokens.css"), "utf8");
const names = [...new Set(css.match(/--[a-z0-9-]+(?=\s*:)/g) ?? [])];

/** Tokens are named by role, so a restyle never leaves a name that lies. */
const THEME_WORDS = [
  "tropic",
  "jungle",
  "palm",
  "resort",
  "beach",
  "lagoon",
  "coral",
  "coconut",
  "hibiscus",
  "banana",
  "surf",
  "american",
  "usa",
  "liberty",
  "eagle",
  "stripes",
  "jacaranda",
  "plumbob",
  "sims",
  "sand",
  "grass",
  "canopy",
  "turquoise",
  "lavender",
  "purple",
];

describe("tokens.css", () => {
  it("declares custom properties", () => {
    expect(names.length).toBeGreaterThan(20);
  });

  it("names every custom property by role, never by theme, place, plant or colour", () => {
    const themed = names.filter((name) =>
      THEME_WORDS.some((word) => name.includes(word))
    );
    expect(themed).toEqual([]);
  });
});
