import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LEVELS } from "./terrain";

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
  "american",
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

const root = join(__dirname, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const darkStart = css.indexOf("@media (prefers-color-scheme: dark)");
const day = css.slice(0, darkStart);
const night = css.slice(darkStart);

/** The value a token has in one sheet of tokens.css. */
function tokenIn(sheet: string, name: string): string {
  const match = sheet.match(
    new RegExp(`${name}:\\s*(#[0-9a-f]{3,8})\\s*;`, "i")
  );
  if (!match?.[1]) throw new Error(`${name} not found`);
  return match[1].toLowerCase();
}

describe("colours repeated outside tokens.css", () => {
  const layout = read("src/layouts/Layout.astro");
  const manifest = JSON.parse(read("public/site.webmanifest"));
  const og = read("src/pages/og/[slug].png.ts");

  const themeColour = (scheme: string) =>
    layout
      .match(
        new RegExp(
          `<meta name="theme-color" content="(#[0-9a-f]{6})" media="\\(prefers-color-scheme: ${scheme}\\)"`,
          "i"
        )
      )?.[1]
      ?.toLowerCase();

  it("gives the theme-color metas the day and night paper", () => {
    expect(themeColour("light")).toBe(tokenIn(day, "--paper"));
    expect(themeColour("dark")).toBe(tokenIn(night, "--paper"));
  });

  it("gives the web manifest the day paper", () => {
    expect(manifest.background_color.toLowerCase()).toBe(
      tokenIn(day, "--paper")
    );
    expect(manifest.theme_color.toLowerCase()).toBe(tokenIn(day, "--paper"));
  });

  it("gives the Open Graph cards the night colours", () => {
    const constant = (name: string) =>
      og
        .match(new RegExp(`const ${name} = "(#[0-9a-f]{6})"`, "i"))?.[1]
        ?.toLowerCase();
    expect(constant("PAPER")).toBe(tokenIn(night, "--paper"));
    expect(constant("INK")).toBe(tokenIn(night, "--ink"));
    expect(constant("MUTED")).toBe(tokenIn(night, "--muted"));
    expect(constant("CONTOUR")).toBe(tokenIn(night, "--contour"));
    expect(constant("LILAC")).toBe(tokenIn(night, "--signal"));
  });
});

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

describe("the terraces and their colours", () => {
  const count = (sheet: string, prefix: string) =>
    new Set(sheet.match(new RegExp(`${prefix}-\\d+(?=\\s*:)`, "g"))).size;
  const island = read("src/components/Island.astro");

  it("gives every contour level a flat-map tint and a band rule, in both schemes", () => {
    for (const sheet of [day, night]) {
      expect(count(sheet, "--land")).toBe(LEVELS.length);
    }
    for (let band = 1; band <= LEVELS.length; band++) {
      expect(island).toContain(`.band-${band} {`);
      expect(island).toContain(`fill: var(--land-${band});`);
    }
    expect(island).not.toContain(`.band-${LEVELS.length + 1} {`);
  });

  it("numbers the raised terrain tints without a gap, in both schemes", () => {
    const tints = count(day, "--terrain");
    expect(tints).toBeGreaterThan(1);
    expect(tints).toBeLessThanOrEqual(LEVELS.length);
    expect(count(night, "--terrain")).toBe(tints);
    for (let tint = 1; tint <= tints; tint++) {
      expect(day).toContain(`--terrain-${tint}:`);
      expect(night).toContain(`--terrain-${tint}:`);
    }
  });
});
