import { readdirSync, readFileSync } from "node:fs";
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
  "violet",
  "lilac",
  "paper",
  "ink",
  "serif",
  "mono",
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

  it("gives the theme-color metas the day and night surface", () => {
    expect(themeColour("light")).toBe(tokenIn(day, "--surface"));
    expect(themeColour("dark")).toBe(tokenIn(night, "--surface"));
  });

  it("gives the web manifest the day surface", () => {
    expect(manifest.background_color.toLowerCase()).toBe(
      tokenIn(day, "--surface")
    );
    expect(manifest.theme_color.toLowerCase()).toBe(tokenIn(day, "--surface"));
  });

  it("gives the Open Graph cards the night colours", () => {
    const constant = (name: string) =>
      og
        .match(new RegExp(`const ${name} = "(#[0-9a-f]{6})"`, "i"))?.[1]
        ?.toLowerCase();
    expect(constant("SURFACE")).toBe(tokenIn(night, "--surface"));
    expect(constant("TEXT")).toBe(tokenIn(night, "--text"));
    expect(constant("TEXT_MUTED")).toBe(tokenIn(night, "--text-muted"));
    expect(constant("ACCENT_LINE")).toBe(tokenIn(night, "--accent-line"));
    expect(constant("ACCENT")).toBe(tokenIn(night, "--accent"));
  });
});

describe("tokens.css", () => {
  it("declares custom properties", () => {
    expect(names.length).toBeGreaterThan(20);
  });

  it("names every custom property by role, never by theme, place, plant or colour", () => {
    const themed = names.filter((name) =>
      name
        .slice(2)
        .split("-")
        .some((part) => THEME_WORDS.includes(part))
    );
    expect(themed).toEqual([]);
  });
});

describe("colours outside tokens.css", () => {
  const styled = (dir: string): string[] =>
    readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(css|astro)$/.test(file))
      .map((file) => join(dir, file))
      .filter((file) => file !== "src/styles/tokens.css");

  it("keeps every colour in a style sheet or component in tokens.css", () => {
    const stray = styled("src").flatMap((file) =>
      read(file)
        .split("\n")
        .filter((line) => !line.includes('name="theme-color"'))
        .filter((line) =>
          /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i.test(line)
        )
        .map((line) => `${file}: ${line.trim()}`)
    );
    expect(stray).toEqual([]);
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
});
