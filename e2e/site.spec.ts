import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { FIELD_NOTES } from "../src/lib/field-notes";
import { KONAMI } from "../src/lib/key-sequence";
import { LANDMARKS, plateName } from "../src/lib/landmarks";
import { BELLA_LINE } from "../src/lib/missing-page";
import { OCCASION_LINES, type Occasion } from "../src/lib/occasions";
import { petal } from "../src/lib/petals";
import { requireWebgl } from "./helpers";

const PAGES = [
  "/",
  "/work",
  "/projects",
  "/projects/mapcairn",
  "/projects/geolint",
  "/blog",
  "/blog/tags",
  "/blog/coldest-summer-we-have-left",
  "/blog/geolint",
  "/blog/remark-smartypants",
  "/notes",
  "/notes/2026-12-15-zed",
  "/now",
  "/shelf",
  "/uses",
  "/colophon",
  "/links",
  "/malak",
  "/palestine",
  "/this-page-does-not-exist",
];

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
Measures the raised island's labels once two samples in a row agree, because
the scene places them from the camera and a sample taken mid-move is not the
settled layout.
*/
async function settledLabelBoxes(
  stage: Locator,
  { visibleOnly }: { visibleOnly: boolean }
): Promise<Box[]> {
  const measure = () =>
    stage.locator(".island-labels .plate").evaluateAll(
      (plates, onlyVisible) => ({
        total: plates.length,
        boxes: plates
          .filter((plate) => !onlyVisible || plate.checkVisibility())
          .map((plate) => {
            const { left, right, top, bottom } = plate.getBoundingClientRect();
            return { left, right, top, bottom };
          }),
      }),
      visibleOnly
    );
  let previous = "";
  let settled: Box[] = [];
  await expect
    .poll(
      async () => {
        const { total, boxes } = await measure();
        settled = boxes;
        const key = JSON.stringify(boxes);
        const steady = total > 0 && key === previous;
        previous = key;
        return steady;
      },
      { timeout: 20_000, intervals: [100, 200, 300] }
    )
    .toBe(true);
  return settled;
}

/** A press that starts WebGL blocks the page while software rendering warms up. */
const RENDER = { timeout: 30_000 };

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function scan(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`);
}

test.describe("navigation and focus", () => {
  test("the skip link is the first tab stop and moves focus to main", async ({
    page,
  }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("the main nav lists the sections, with no Home link", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link")
    ).toHaveText(["Shelf", "Now", "Projects", "Links"]);
    await expect(page.locator(".site-brand")).toHaveAttribute("href", "/");
  });

  test("the main nav marks the current page", async ({ page }) => {
    await page.goto("/projects/mapcairn");
    const current = page
      .getByRole("navigation", { name: "Main" })
      .locator('[aria-current="page"]');
    await expect(current).toHaveText("Projects");
    await page.goto("/now");
    await expect(current).toHaveText("Now");
    await page.goto("/links");
    await expect(current).toHaveText("Links");
    await page.goto("/");
    await expect(current).toHaveCount(0);
    await page.goto("/shelf");
    await expect(current).toHaveText("Shelf");
    const more = page
      .getByRole("navigation", { name: "More" })
      .locator('[aria-current="page"]');
    await page.goto("/work");
    await expect(current).toHaveCount(0);
    await expect(more).toHaveText("Work");
    await page.goto("/blog/coldest-summer-we-have-left");
    await expect(current).toHaveCount(0);
    await expect(more).toHaveText("Writing");
    await page.goto("/notes/2026-12-15-zed");
    await expect(more).toHaveText("Notes");
  });

  for (const width of [320, 390]) {
    test(`the shelf's landmarks are compact rows that never overlap at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/shelf");
      const links = page
        .getByRole("navigation", { name: "On the shelf" })
        .getByRole("link");
      await expect(links).toHaveCount(5);
      const rows = await links.evaluateAll((elements) =>
        elements.map((element) => {
          const box = element.getBoundingClientRect();
          const name = element
            .querySelector(".shelf-map-name")
            ?.getBoundingClientRect();
          return {
            top: box.top,
            bottom: box.bottom,
            left: box.left,
            name: name?.height ?? 0,
          };
        })
      );
      rows.forEach((row, index) => {
        expect(row.bottom - row.top).toBeLessThanOrEqual(64);
        expect(row.name).toBeLessThan(30);
        const next = rows[index + 1];
        if (next) {
          expect(next.left).toBe(row.left);
          expect(next.top).toBeGreaterThanOrEqual(row.bottom);
        }
      });
    });
  }

  test("the main nav fits on one line on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/");
    const tops = await page
      .locator(".site-header nav a")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
  });

  test("every nav link leads somewhere that exists", async ({ page }) => {
    await page.goto("/");
    const links = page
      .getByRole("navigation", { name: /^(Main|More)$/ })
      .getByRole("link");
    const hrefs = await links.evaluateAll((els) =>
      els.map((el) => (el as HTMLAnchorElement).getAttribute("href"))
    );
    expect(hrefs.length).toBeGreaterThanOrEqual(8);
    for (const href of hrefs) {
      const response = await page.request.get(href as string);
      expect(response.status(), href as string).toBe(200);
    }
  });

  test("Malak is linked from the footer, not the home page body", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("main").getByRole("link", { name: "Malak" })
    ).toHaveCount(0);
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: "Malak" })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Malak");
  });

  test("the footer keeps to one feed link, one email link and no copyright line", async ({
    page,
  }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "RSS" })).toHaveCount(1);
    await expect(footer.getByRole("link", { name: "Atom" })).toHaveCount(0);
    await expect(footer.getByRole("link", { name: "JSON Feed" })).toHaveCount(
      0
    );
    await expect(
      footer.getByRole("link", { name: "Copy email" })
    ).toHaveAttribute("href", /^mailto:/);
    await expect(footer.getByRole("button", { name: "Copy" })).toHaveCount(0);
    await expect(footer).not.toContainText("©");
  });

  test("the footer links to the next and previous sites in the webring", async ({
    page,
  }) => {
    await page.goto("/now");
    const ring = page.getByRole("navigation", { name: "Webring" });
    await expect(
      ring.getByRole("link", { name: "Hotline Webring" })
    ).toHaveAttribute("href", "https://hotlinewebring.club/");
    await expect(
      ring.getByRole("link", { name: "Previous site" })
    ).toHaveAttribute(
      "href",
      "https://hotlinewebring.club/timothybrits/previous"
    );
    await expect(ring.getByRole("link", { name: "Next site" })).toHaveAttribute(
      "href",
      "https://hotlinewebring.club/timothybrits/next"
    );
  });

  test("Palestine is linked from the footer, not the island", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("main").getByRole("link", { name: /Palestine/ })
    ).toHaveCount(0);
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: "Why I stand with Palestine" })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Palestine"
    );
  });
});

test.describe("code blocks", () => {
  test("every code block has a copy button that copies its text", async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/projects/mapcairn");
    const block = page.locator(".code-block").first();
    await block.getByRole("button", { name: "Copy code" }).click();
    await expect(block.getByRole("button")).toHaveText("Copied!");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(await block.locator("code").textContent());
  });

  test("a post's code blocks get copy buttons too", async ({ page }) => {
    await page.goto("/blog/geolint");
    await expect(
      page.locator(".code-block").first().getByRole("button")
    ).toHaveText("Copy");
  });

  test("the copy button stays put when the code scrolls sideways", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/projects/geolint");
    const block = page.locator(".code-block").first();
    const button = block.getByRole("button", { name: "Copy code" });
    const before = await button.boundingBox();
    await block.locator("pre").evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    expect(await button.boundingBox()).toEqual(before);
  });

  test("a code block that scrolls sideways fades at the edge it can scroll towards", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/projects/geolint");
    const scroller = page.locator(".code-scroll").first();
    await expect(scroller).toHaveAttribute("data-more-end", "");
    await expect(scroller).not.toHaveAttribute("data-more-start", "");
    await scroller.locator("pre").evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await expect(scroller).toHaveAttribute("data-more-start", "");
    await expect(scroller).not.toHaveAttribute("data-more-end", "");
  });

  test("a code block that fits has no fade", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/projects/geolint");
    const scroller = page.locator(".code-scroll").first();
    await expect(scroller.locator("pre")).toBeVisible();
    await expect(scroller).not.toHaveAttribute("data-more-end", "");
    await expect(scroller).not.toHaveAttribute("data-more-start", "");
  });

  test("a code block uses more than the reading measure on a desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/projects/mapcairn");
    const [block, paragraph] = await Promise.all([
      page.locator(".page > .code-block").first().boundingBox(),
      page.locator(".page > p").first().boundingBox(),
    ]);
    expect(block?.width).toBeGreaterThan(paragraph?.width ?? Infinity);
  });
});

test.describe("layout", () => {
  for (const width of [320, 390, 768, 1280]) {
    test(`nothing scrolls sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/", "/blog", "/blog/coldest-summer-we-have-left"]) {
        await page.goto(path);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
        );
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
    });
  }

  test("links and buttons in the chrome are at least 44px tall on a phone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    const targets = page.locator(
      ".site-header nav a, .site-footer a, .app-button, .app-actions a"
    );
    const heights = await targets.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().height)
    );
    expect(heights.length).toBeGreaterThan(10);
    for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
  });

  test("tag links and post navigation are named and at least 44px tall", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    for (const path of ["/blog", "/blog/tags", "/blog/hello-world"]) {
      await page.goto(path);
      const heights = await page
        .locator(".post-tags a, .tag-title, .post-nav-link")
        .evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect().height)
        );
      expect(heights.length, path).toBeGreaterThan(0);
      for (const height of heights)
        expect(height, path).toBeGreaterThanOrEqual(44);
    }
    await expect(
      page.locator(".post-nav-link").first().locator(".meta-label")
    ).toHaveText(/Previous|Next/);
  });

  test("the coordinates leave the sheet strip on a phone only", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await expect(page.locator(".sheet-strip .coordinates")).toBeHidden();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator(".sheet-strip .coordinates")).toBeVisible();
  });

  test("Writing is a garden: every post once, in its bed, with its stage", async ({
    page,
  }) => {
    await page.goto("/blog");
    const hrefs = await page
      .locator(".post-title")
      .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    await expect(page.locator("main section > h2")).toHaveText([
      "Software and maps",
      "Life",
      "Games, film and sport",
      "Space and climate",
      "Seedlings",
    ]);
    const geolint = page.locator("li", {
      has: page.locator('a.post-title[href="/blog/geolint"]'),
    });
    await expect(geolint.locator(".stage")).toHaveText("Evergreen");
    await expect(page.locator("#stages dt")).toHaveText([
      "Seedling",
      "Budding",
      "Evergreen",
    ]);
    await expect(
      page.locator(".seedlings").getByRole("link").first()
    ).toHaveAttribute("href", /^\/notes\//);
  });

  test("the post page shows reading progress as the page scrolls", async ({
    page,
  }) => {
    await page.goto("/blog/coldest-summer-we-have-left");
    const bar = page.locator("#reading-progress");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect
      .poll(() => bar.evaluate((el) => getComputedStyle(el).transform))
      .toBe("matrix(1, 0, 0, 1, 0, 0)");
  });
});

test.describe("home page", () => {
  test("the island comes first, then projects and writing", async ({
    page,
  }) => {
    await page.goto("/");
    const order = await page
      .locator("#h-projects, #h-island, #h-writing")
      .evaluateAll((els) => els.map((el) => el.id));
    expect(order).toEqual(["h-island", "h-projects", "h-writing"]);
    await expect(
      page.locator(
        "#projects img[src='/img/mapcairn-playground.3dbae962.webp']"
      )
    ).toHaveAttribute("width", "1280");
  });

  test("the email button opens a mail to the contact address", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Email me" })).toHaveAttribute(
      "href",
      /^mailto:/
    );
  });

  test("a post offers a reply by email with its title as the subject", async ({
    page,
  }) => {
    await page.goto("/blog/cabo-verde-spain");
    await expect(
      page.getByRole("link", { name: "Reply by email" })
    ).toHaveAttribute("href", /^mailto:[^?]+\?subject=Re%3A%20Cabo%20Verde/);
  });

  test("the notes page shows each note in full, linked to its own page", async ({
    page,
  }) => {
    await page.goto("/notes");
    const zed = page.locator(".note", { hasText: "Zed" });
    await expect(zed).toContainText("stays out of the way");
    await zed.getByRole("link", { name: "15 December 2026" }).click();
    await expect(page).toHaveURL(/\/notes\/2026-12-15-zed$/);
    await expect(page).toHaveTitle(/^I’ve moved from VS Code to Zed · /);
    await expect(
      page.getByRole("link", { name: "Reply by email" })
    ).toHaveAttribute(
      "href",
      /\?subject=Re%3A%20I%E2%80%99ve%20moved%20from%20VS%20Code/
    );
  });

  test("every badge is a link to a page that exists", async ({ page }) => {
    await page.goto("/");
    const badges = page.locator(".badges li");
    const links = page.locator(".badges li > a.badge");
    await expect(links).toHaveCount(await badges.count());
    const hrefs = await links.evaluateAll((els) =>
      els.map((el) => (el as HTMLAnchorElement).getAttribute("href"))
    );
    for (const href of hrefs) {
      const response = await page.request.get(href as string);
      expect(response.status(), href as string).toBe(200);
    }
  });

  test("the links page offers an 88x31 button other sites can embed", async ({
    page,
  }) => {
    await page.goto("/links");
    const button = page.locator("img.site-button");
    await expect(button).toBeVisible();
    expect(
      await button.evaluate((img: HTMLImageElement) => [
        img.naturalWidth,
        img.naturalHeight,
      ])
    ).toEqual([88, 31]);
    const shown = await button.boundingBox();
    expect([shown?.width, shown?.height]).toEqual([176, 62]);
    const response = await page.request.get("/88x31.png");
    expect(response.status()).toBe(200);
    expect(response.headers()["cross-origin-resource-policy"]).toBe(
      "cross-origin"
    );
  });
});

test.describe("tags", () => {
  test("a tag on one post is plain text and its old page redirects", async ({
    page,
  }) => {
    await page.goto("/blog/hello-world");
    const tags = page.locator(".post-tags").first();
    await expect(tags.getByRole("link", { name: "personal" })).toHaveAttribute(
      "href",
      "/blog/tags/personal"
    );
    await expect(tags.getByRole("link", { name: "meta" })).toHaveCount(0);
    await expect(tags).toContainText("meta");
    const old = await page.request.get("/blog/tags/meta", { maxRedirects: 0 });
    expect(old.status()).toBe(301);
    expect(old.headers().location).toMatch(/\/blog\/tags$/);
    expect((await page.request.get("/blog/tags/personal")).status()).toBe(200);
  });
});

test.describe("fonts", () => {
  test("both typefaces are served from the site and the reading face loads", async ({
    page,
  }) => {
    await page.goto("/");
    const faces = await page.evaluate(async () => {
      await document.fonts.ready;
      const found: { family: string; status: string }[] = [];
      document.fonts.forEach(({ family, status }) => {
        found.push({ family, status });
      });
      return found;
    });
    for (const name of ["Newsreader", "JetBrains Mono"]) {
      expect(
        faces.some(({ family }) => family.includes(name)),
        name
      ).toBe(true);
    }
    expect(
      faces.some(
        ({ family, status }) =>
          family.includes("Newsreader") && status === "loaded"
      )
    ).toBe(true);
  });
});

test.describe("schemes", () => {
  test("day is warm paper and night is a dark chart", async ({ browser }) => {
    for (const [scheme, expected] of [
      ["light", "rgb(244, 241, 234)"],
      ["dark", "rgb(23, 20, 31)"],
    ] as const) {
      const context = await browser.newContext({ colorScheme: scheme });
      const page = await context.newPage();
      await page.goto("/");
      const background = await page.evaluate(
        () => getComputedStyle(document.documentElement).backgroundColor
      );
      expect(background, scheme).toBe(expected);
      await context.close();
    }
  });

  test("forced colours still marks only the current page and keeps button borders", async ({
    browser,
  }) => {
    const context = await browser.newContext({ forcedColors: "active" });
    const page = await context.newPage();
    await page.goto("/now");
    const underlined = await page
      .locator(".site-header nav a")
      .evaluateAll((els) =>
        els
          .filter(
            (el) => getComputedStyle(el).textDecorationLine === "underline"
          )
          .map((el) => el.textContent)
      );
    expect(underlined).toEqual(["Now"]);
    await page.goto("/");
    const border = await page
      .locator(".app-button")
      .first()
      .evaluate((el) => getComputedStyle(el).borderTopWidth);
    expect(border).toBe("1px");
    await context.close();
  });

  test("reduced motion removes transitions", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    const duration = await page
      .locator(".app-button")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(["0s", "0.00001s", "1e-05s"]).toContain(duration);
    await context.close();
  });

  test("view transitions keep the chrome still and stop under reduced motion", async ({
    browser,
  }) => {
    const names = async (reducedMotion: "reduce" | "no-preference") => {
      const context = await browser.newContext({ reducedMotion });
      const page = await context.newPage();
      await page.goto("/");
      const result = await page.evaluate(() =>
        [".site-header", ".site-footer"].map(
          (selector) =>
            getComputedStyle(document.querySelector(selector) as Element)
              .viewTransitionName
        )
      );
      await context.close();
      return result;
    };
    expect(await names("no-preference")).toEqual([
      "site-header",
      "site-footer",
    ]);
    expect(await names("reduce")).toEqual(["none", "none"]);
  });

  test("reduced motion collapses every animation", async ({ browser }) => {
    const animated = () => {
      const found: { name: string; duration: string; count: string }[] = [];
      for (const el of document.querySelectorAll("*")) {
        for (const pseudo of [null, "::before", "::after"]) {
          const style = getComputedStyle(el, pseudo);
          if (style.animationName !== "none") {
            found.push({
              name: `${el.tagName.toLowerCase()}${pseudo ?? ""} ${style.animationName}`,
              duration: style.animationDuration,
              count: style.animationIterationCount,
            });
          }
        }
      }
      return found;
    };
    const collapsed = new Set(["0s", "0.00001s", "1e-05s"]);
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    for (const path of ["/", "/shelf", "/blog"]) {
      await page.goto(path);
      for (const { name, duration, count } of await page.evaluate(animated)) {
        expect(collapsed.has(duration), `${path} ${name}`).toBe(true);
        expect(count, `${path} ${name} iterations`).toBe("1");
      }
    }
    await context.close();

    // The control: without the preference the probe does see the marker's animation.
    const control = await (
      await browser.newContext({ reducedMotion: "no-preference" })
    ).newPage();
    await control.goto("/");
    expect(await control.evaluate(animated)).not.toEqual([]);
    await control.context().close();
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the home page still has all of its content", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Hi, I'm Timothy. I make maps, play The Sims and tend roses."
    );
    await expect(page.getByRole("heading", { name: "MapCairn" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Browse the shelf" })
    ).toHaveAttribute("href", "/shelf");
    await expect(page.getByRole("link", { name: "Email me" })).toHaveAttribute(
      "href",
      "/work#contact"
    );
    await expect(
      page.getByRole("link", { name: "Email", exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "hear from you" })
    ).toBeVisible();
    await expect(page.locator("[data-sound]")).toBeHidden();
  });

  test("the observatory shows its sketch of three orbits and no button", async ({
    page,
  }) => {
    await page.goto("/shelf");
    await expect(page.locator(".three-body-sketch")).toBeVisible();
    await expect(page.locator("[data-three-body-toggle]")).toBeHidden();
  });
});

test.describe("easter eggs", () => {
  /**
  The petal count is private to the script, so read it from the page and check
  each petal sits where `petal()` puts it for that count.
  */
  const expectPetalSpread = async (petals: Locator) => {
    await expect(petals.first()).toBeAttached();
    const count = await petals.count();
    expect(count).toBeGreaterThan(1);
    await expect(petals).toHaveCount(count);
    for (const index of [0, count - 1]) {
      expect(
        await petals
          .nth(index)
          .evaluate((el) => el.style.getPropertyValue("--left"))
      ).toBe(`${petal(index, count).left}vw`);
    }
  };

  test("keystrokes in the search field are left alone", async ({ page }) => {
    await page.goto("/blog");
    await page.locator("input").first().click();
    await page.keyboard.type("rosebud");
    await expect(page.locator("[data-simoleons]")).toHaveCount(0);
  });

  test("petals fall in season only, and not with reduced motion", async ({
    browser,
  }) => {
    const visit = async (
      iso: string,
      reducedMotion: "reduce" | "no-preference"
    ) => {
      const context = await browser.newContext({ reducedMotion });
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date(iso));
      await page.goto("/");
      // The script has run by load, so a layer that is not there now will not come.
      await page.waitForLoadState("load");
      const petals = page.locator(".petals span");
      return { context, page, petals };
    };

    const october = await visit("2026-10-20T10:00:00", "no-preference");
    await expectPetalSpread(october.petals);
    expect(await scan(october.page)).toEqual([]);
    await october.context.close();

    for (const [iso, reducedMotion] of [
      ["2026-12-07T10:00:00", "no-preference"],
      ["2026-10-20T10:00:00", "reduce"],
    ] as const) {
      const { context, page, petals } = await visit(iso, reducedMotion);
      // The script ends with the sound toggle, so once that is wired up the petals decision is made.
      await expect(page.locator("[data-sound]")).toBeVisible();
      await expect(petals, `${iso} ${reducedMotion}`).toHaveCount(0);
      await context.close();
    }
  });

  test("the petals make one short pass a session, then are gone", async ({
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-10-20T10:00:00") });
    await page.goto("/");
    await expectPetalSpread(page.locator(".petals span"));
    await expect(page.locator(".petals span").first()).toHaveCSS(
      "animation-iteration-count",
      "1"
    );
    await page.clock.runFor(5000);
    await expect(page.locator(".petals")).toHaveCount(0);
    await page.goto("/now");
    await expect(page.locator(".petals")).toHaveCount(0);
  });

  test("an occasion's preview dresses the island and sets the field note", async ({
    page,
  }) => {
    for (const occasion of Object.keys(OCCASION_LINES) as Occasion[]) {
      await page.goto(`/?occasion=${occasion}`);
      await expect(page.locator("html")).toHaveAttribute(
        "data-occasion",
        occasion
      );
      await expect(page.locator(".field-note-text")).toHaveText(
        OCCASION_LINES[occasion]
      );
      const decoration = page.locator(`.occasion-${occasion}`);
      if (occasion === "youth-day") {
        await expect(page.locator(".occasion:visible")).toHaveCount(0);
      } else {
        await expect(decoration).toBeVisible();
        await expect(page.locator(".occasion:visible")).toHaveCount(1);
      }
      expect(await scan(page), occasion).toEqual([]);
    }
    await page.goto("/?occasion=none");
    await expect(page.locator("html")).not.toHaveAttribute("data-occasion");
    await expect(page.locator(".occasion:visible")).toHaveCount(0);
  });

  test("an occasion's drawing stays on the map and clear of its places and labels", async ({
    page,
  }) => {
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const occasion of Object.keys(OCCASION_LINES) as Occasion[]) {
        if (occasion === "youth-day") continue;
        await page.goto(`/?occasion=${occasion}`);
        await expect(page.locator(`.occasion-${occasion}`)).toBeVisible();
        const clashes = await page.evaluate((id) => {
          for (const animation of document.getAnimations()) animation.finish();
          const map = document.querySelector(".island-map");
          if (!map) return ["no map"];
          const frame = map.getBoundingClientRect();
          const plates = [...document.querySelectorAll(".island-labels .plate")]
            .filter((plate) => plate.checkVisibility())
            .map((plate) => plate.getBoundingClientRect());
          const marks = [
            ...document.querySelectorAll(".island-map .landmark"),
          ].map((mark) => mark.getBoundingClientRect());
          const found: string[] = [];
          for (const part of document.querySelectorAll(
            `.occasion-${id} path, .occasion-${id} circle`
          )) {
            const box = part.getBoundingClientRect();
            if (
              box.left < frame.left ||
              box.right > frame.right ||
              box.top < frame.top ||
              box.bottom > frame.bottom
            ) {
              found.push(`off the map: ${part.getAttribute("class")}`);
            }
            for (const other of [...plates, ...marks]) {
              if (
                box.left < other.right &&
                box.right > other.left &&
                box.top < other.bottom &&
                box.bottom > other.top
              ) {
                found.push(
                  `on a label or place: ${part.getAttribute("class")}`
                );
              }
            }
          }
          return found;
        }, occasion);
        expect(clashes, `${occasion} at ${width}px`).toEqual([]);
      }
    }
  });

  test("Christmas starts at midnight in Pretoria, not in UTC", async ({
    browser,
  }) => {
    for (const [iso, expected] of [
      ["2026-12-23T21:59:00Z", null],
      ["2026-12-23T22:00:00Z", "christmas"],
      ["2026-12-26T21:59:00Z", "christmas"],
      ["2026-12-26T22:00:00Z", null],
    ] as const) {
      const context = await browser.newContext({ timezoneId: "UTC" });
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date(iso));
      await page.goto("/");
      await expect(page.locator("[data-sound]")).toBeVisible();
      const html = page.locator("html");
      if (expected) {
        await expect(html, iso).toHaveAttribute("data-occasion", expected);
        await expect(page.locator(".occasion-christmas"), iso).toBeVisible();
      } else {
        await expect(html, iso).not.toHaveAttribute("data-occasion");
      }
      await context.close();
    }
  });

  test("occasion decorations move for five seconds at most, and not at all with reduced motion", async ({
    browser,
  }) => {
    const longest = (page: Page) =>
      page.evaluate(() =>
        Math.max(
          0,
          ...[...document.querySelectorAll(".occasion *")].flatMap((el) =>
            el.getAnimations().map((animation) => {
              const timing = animation.effect?.getComputedTiming();
              return Number(timing?.endTime ?? 0);
            })
          )
        )
      );
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      const context = await browser.newContext({ reducedMotion });
      const page = await context.newPage();
      for (const occasion of Object.keys(OCCASION_LINES)) {
        await page.goto(`/?occasion=${occasion}`);
        await expect(page.locator("html")).toHaveAttribute(
          "data-occasion",
          occasion
        );
        const end = await longest(page);
        if (reducedMotion === "reduce") {
          expect(end, occasion).toBe(0);
        } else {
          expect(end, occasion).toBeLessThanOrEqual(5000);
        }
      }
      await context.close();
    }
  });

  test("cheat words add Simoleons to a balance", async ({ page }) => {
    await page.goto("/now");
    await page.keyboard.type("rosebud");
    const balance = page.locator("[data-simoleons]");
    await expect(balance).toHaveText("§1,000");
    await page.keyboard.type("motherlode");
    await expect(balance).toHaveText("§51,000");
  });

  test("sound starts off, and the toggle is remembered", async ({ page }) => {
    await page.goto("/");
    const toggle = page.locator("[data-sound]");
    await expect(toggle).toHaveAccessibleName("Sound off");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAccessibleName("Sound on");
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    const box = await toggle.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test("a label click plays a soft note from the scale, only with sound on", async ({
    page,
  }) => {
    const spy = () => {
      const w = window as unknown as {
        __made: number;
        __freqs: number[];
        AudioContext: typeof AudioContext;
      };
      w.__made = 0;
      w.__freqs = [];
      const Real = w.AudioContext;
      w.AudioContext = class extends Real {
        constructor() {
          super();
          w.__made++;
          const make = this.createOscillator.bind(this);
          this.createOscillator = () => {
            const osc = make();
            w.__freqs.push(-1);
            const at = w.__freqs.length - 1;
            let value = 0;
            Object.defineProperty(osc.frequency, "value", {
              get: () => value,
              set: (v: number) => {
                value = v;
                w.__freqs[at] = v;
              },
            });
            return osc;
          };
        }
      };
    };
    const probe = () =>
      page.evaluate(() => {
        const w = window as unknown as { __made: number; __freqs: number[] };
        return { made: w.__made, freqs: w.__freqs };
      });
    const pressFirstLabel = async () => {
      await page.goto("/");
      await page.locator("[data-sound]").waitFor();
      await page.evaluate(() =>
        document.addEventListener("click", (e) => e.preventDefault())
      );
      await page.locator(".island-labels li:first-child a").click();
    };

    await page.addInitScript(() => localStorage.setItem("sound", "on"));
    await page.addInitScript(spy);
    await pressFirstLabel();
    const on = await probe();
    expect(on.made).toBe(1);
    expect(on.freqs).toHaveLength(2);
    expect(on.freqs[0]).toBeCloseTo(293.66);
    expect(on.freqs[1]).toBeCloseTo(587.32);
  });

  test("a label click makes no sound and no audio context when sound is off", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __made: number };
      w.__made = 0;
      const Real = window.AudioContext;
      window.AudioContext = class extends Real {
        constructor() {
          super();
          w.__made++;
        }
      };
    });
    await page.goto("/");
    await page.locator("[data-sound]").waitFor();
    await page.evaluate(() =>
      document.addEventListener("click", (e) => e.preventDefault())
    );
    await page.locator(".island-labels li:first-child a").click();
    expect(
      await page.evaluate(
        () => (window as unknown as { __made: number }).__made
      )
    ).toBe(0);
  });

  test("the observatory loads its three suns on a press and removes them on the next", async ({
    page,
  }) => {
    await page.goto("/shelf");
    await requireWebgl(page);
    const stage = page.locator("[data-three-body-stage]");
    const before = await stage.boundingBox();
    await expect(stage.locator("canvas")).toHaveCount(0);

    await page.getByRole("button", { name: "Watch three suns" }).click(RENDER);
    const stop = page.getByRole("button", { name: "Stop the suns" });
    await expect(stop).toBeVisible();
    await expect(stop).toBeFocused();
    await expect(stage.locator("canvas")).toHaveCount(1);
    await expect(stage.locator("canvas")).toHaveAttribute(
      "aria-hidden",
      "true"
    );
    await expect(page.locator(".three-body-sketch")).toBeHidden();
    const after = await stage.boundingBox();
    expect(after?.width).toBe(before?.width);
    expect(after?.height).toBe(before?.height);
    expect(await scan(page)).toEqual([]);

    await stop.click(RENDER);
    await expect(stage.locator("canvas")).toHaveCount(0);
    await expect(page.locator(".three-body-sketch")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Watch three suns" })
    ).toBeFocused();
  });

  test("a marker hovers over the island's house and glows when the house is pointed at", async ({
    page,
  }) => {
    await page.goto("/");
    const house = page.locator('[data-landmark="house"]');
    const marker = house.locator("[data-marker]");
    await expect(marker).toHaveCount(1);
    await expect(marker).toHaveAttribute("aria-hidden", "true");
    await expect(marker).toHaveClass(/no-print/);

    const walls = await house
      .locator(".landmark-body path")
      .first()
      .boundingBox();
    const gem = await marker.boundingBox();
    expect(walls).not.toBeNull();
    expect(gem).not.toBeNull();
    if (walls && gem) {
      expect(gem.y + gem.height).toBeLessThan(walls.y);
      expect(
        Math.abs(gem.x + gem.width / 2 - (walls.x + walls.width / 2))
      ).toBeLessThan(3);
    }

    await expect(marker).toHaveCSS("filter", "none");
    await page.getByText("Browse as a list").click();
    await page.locator('.island-list [data-place="house"] a').hover();
    await expect(marker).toHaveCSS("filter", /drop-shadow/);
  });

  test("the marker turns a couple of times and then rests", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".marker-spin")).toHaveCSS(
      "animation-iteration-count",
      "2"
    );
    await expect(page.locator(".marker-bob")).toHaveCSS(
      "animation-iteration-count",
      "4"
    );
  });

  test("the marker holds still with reduced motion", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator(".marker-spin")).toHaveCSS(
      "animation-name",
      "none"
    );
    await context.close();
  });

  test("the Konami code opens a star map whose planets link to the island's pages", async ({
    page,
  }) => {
    await page.goto("/now");
    const back = page.locator("main a").first();
    await back.focus();
    const enter = async () => {
      for (const key of KONAMI) {
        await page.keyboard.press(
          key.replace(/^arrow(\w)/, (_, c: string) => `Arrow${c.toUpperCase()}`)
        );
      }
    };
    await enter();
    const map = page.getByRole("dialog", { name: "Star map" });
    await expect(map).toBeVisible();
    await expect(map.getByRole("button", { name: "Close" })).toBeFocused();
    const links = map
      .getByRole("navigation", { name: "Planets" })
      .getByRole("link");
    await expect(links).toHaveCount(LANDMARKS.length);
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(map).toHaveCount(0);
    await expect(back).toBeFocused();
    await enter();
    await map.getByRole("heading", { name: "Star map" }).click();
    await expect(map).toBeVisible();
    await page.mouse.click(2, 2);
    await expect(map).toHaveCount(0);
    await enter();
    await map.getByRole("link", { name: "Writing", exact: true }).click();
    await expect(page).toHaveURL(/\/blog$/);
  });

  test("now and then the 404 page says Bella Goth isn't here either", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Math.random = () => 0;
    });
    await page.goto("/this-page-does-not-exist");
    await expect(page.locator('[data-role="404-message"]')).toHaveText(
      BELLA_LINE
    );
  });

  test("typing 2004 raises the island with bloom on, and back", async ({
    page,
  }) => {
    await page.goto("/");
    await requireWebgl(page);
    const stage = page.locator("[data-island-stage]");
    await page.keyboard.type("2004");
    await expect(stage).toHaveAttribute("data-raised", RENDER);
    await expect(stage).toHaveAttribute("data-era", "2004", RENDER);
    await expect(page.locator(".egg-toast")).toContainText(
      "Bloom: maximum",
      RENDER
    );
    await page.keyboard.type("2004");
    await expect(stage).not.toHaveAttribute("data-era", RENDER);
  });

  test("typing 2004 still raises the island when the bloom code cannot load", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route(/UnrealBloomPass.*\.js/, (route) => route.abort());
    await page.goto("/");
    await requireWebgl(page);
    const stage = page.locator("[data-island-stage]");
    await page.keyboard.type("2004");
    await expect(stage).toHaveAttribute("data-raised", RENDER);
    await expect(stage).toHaveAttribute("data-era", "2004", RENDER);
    await expect(page.locator("[data-island-stage] canvas")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a printed page ends with the sheet title block", async ({ page }) => {
    await page.goto("/now");
    await page.emulateMedia({ media: "print" });
    const block = page.locator(".print-block");
    await expect(block).toBeVisible();
    await expect(block).toContainText("Scale 1:1");
    await page.emulateMedia({ media: "screen" });
    await expect(block).toBeHidden();
  });
});

test.describe("the island", () => {
  for (const [width, height] of [
    [1440, 780],
    [1280, 720],
  ]) {
    test(`the heading, map and legend fit a ${width}x${height} window`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      const head = await page.locator(".island-head").boundingBox();
      const plate = await page.locator(".island-plate").boundingBox();
      const span = (plate?.y ?? 0) + (plate?.height ?? 0) - (head?.y ?? 0);
      expect(span).toBeLessThanOrEqual(height);
    });
  }

  test("every plate is a named link a keyboard can reach, tall enough to tap", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    const plates = page
      .getByRole("list", { name: "Places on the map" })
      .getByRole("link");
    await expect(plates).toHaveCount(LANDMARKS.length);
    for (const [index, landmark] of LANDMARKS.entries()) {
      const plate = plates.nth(index);
      await expect(plate).toHaveAccessibleName(landmark.short);
      await expect(plate).not.toHaveAttribute("tabindex", "-1");
      const box = await plate.boundingBox();
      expect(box?.height ?? 0, landmark.id).toBeGreaterThanOrEqual(24);
    }
    await plates.first().focus();
    await expect(plates.first()).toBeFocused();

    await page.setViewportSize({ width: 1280, height: 800 });
    for (const [index, landmark] of LANDMARKS.entries()) {
      await expect(plates.nth(index)).toHaveAccessibleName(plateName(landmark));
    }
  });

  test("on the narrowest phone the list links every place instead of the plates", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/");
    await expect(
      page.getByRole("list", { name: "Places on the map" })
    ).toBeHidden();
    await page.getByText("Browse as a list").click();
    await expect(
      page
        .getByRole("list", { name: "Every place, with what is there" })
        .getByRole("link")
    ).toHaveCount(LANDMARKS.length);
  });

  test("the list is folded under the map, opens from the keyboard and names each place and its page", async ({
    page,
  }) => {
    await page.goto("/");
    const list = page.getByRole("list", {
      name: "Every place, with what is there",
    });
    await expect(list).toBeHidden();
    const summary = page.locator(".island-more summary");
    await expect(summary).toHaveText("Browse as a list");
    expect((await summary.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(
      44
    );
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(list).toBeVisible();
    await expect(list.getByRole("link")).toHaveCount(LANDMARKS.length);
    await expect(list.getByRole("link").first()).toHaveAccessibleName(
      "The harbour, Work"
    );
    expect(await scan(page)).toEqual([]);
  });

  test("the island keeps no record of visits and greys nothing out", async ({
    page,
  }) => {
    await page.goto("/work");
    await page.goto("/");
    await expect(page.getByText(/Explored \d+ of/)).toHaveCount(0);
    await expect(page.locator(".island .visited")).toHaveCount(0);
    await expect(page.locator(".island")).not.toContainText("✓");
    await expect(page.locator("[data-fog]")).toHaveCount(0);
    for (const plate of await page.locator(".plate").all()) {
      await expect(plate).toHaveCSS("opacity", "1");
      await expect(plate).toHaveCSS("border-top-style", "solid");
    }
  });

  test("raising the island keeps focus on its button", async ({ page }) => {
    await page.goto("/");
    await requireWebgl(page);
    await page.getByRole("button", { name: "Raise the island" }).click(RENDER);
    const flatten = page.getByRole("button", { name: "Flatten it" });
    await expect(flatten).toBeFocused(RENDER);
    await expect(page.locator("[data-island-stage]")).toHaveAttribute(
      "data-raised"
    );
    await flatten.click(RENDER);
    await expect(
      page.getByRole("button", { name: "Raise the island" })
    ).toBeFocused(RENDER);
  });

  for (const width of [1440, 1280, 820, 390]) {
    test(`raised at ${width}px, the labels keep a visible gap and stay links`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      await requireWebgl(page);
      await page
        .getByRole("button", { name: "Raise the island" })
        .click(RENDER);
      const stage = page.locator("[data-island-stage]");
      await expect(stage).toHaveAttribute("data-raised", RENDER);
      const boxes = await settledLabelBoxes(stage, { visibleOnly: false });
      expect(boxes).toHaveLength(LANDMARKS.length);
      const GAP = 6;
      for (let a = 0; a < boxes.length; a++) {
        for (let b = a + 1; b < boxes.length; b++) {
          const one = boxes[a] as (typeof boxes)[number];
          const two = boxes[b] as (typeof boxes)[number];
          const apart =
            one.right + GAP <= two.left ||
            two.right + GAP <= one.left ||
            one.bottom + GAP <= two.top ||
            two.bottom + GAP <= one.top;
          expect(apart, `plates ${a} and ${b} are closer than ${GAP}px`).toBe(
            true
          );
        }
      }
      await expect(
        stage.getByRole("link", { name: /Star Wars/ })
      ).toBeVisible();
    });
  }

  for (const width of [320, 390, 430]) {
    test(`raised at ${width}px, every label stays inside the canvas`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      await requireWebgl(page);
      await page
        .getByRole("button", { name: "Raise the island" })
        .click(RENDER);
      const stage = page.locator("[data-island-stage]");
      await expect(stage).toHaveAttribute("data-raised", RENDER);
      const frame = await stage.locator("canvas").boundingBox();
      if (!frame) throw new Error("The raised island has no canvas");
      const boxes = await settledLabelBoxes(stage, { visibleOnly: true });
      for (const box of boxes) {
        expect(box.left).toBeGreaterThanOrEqual(frame.x - 0.5);
        expect(box.right).toBeLessThanOrEqual(frame.x + frame.width + 0.5);
        expect(box.top).toBeGreaterThanOrEqual(frame.y - 0.5);
        expect(box.bottom).toBeLessThanOrEqual(frame.y + frame.height + 0.5);
      }
    });
  }

  test("without a WebGL context the button explains and hands focus on", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        value(this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
          return type === "webgl2"
            ? null
            : Reflect.apply(original, this, [type, ...rest]);
        },
      });
    });
    await page.goto("/");
    const raise = page.getByRole("button", { name: "Raise the island" });
    await raise.focus();
    await page.keyboard.press("Enter");
    await expect(raise).toBeHidden();
    await expect(page.locator("#h-island")).toBeFocused();
    await expect(page.locator("[data-copy-status]")).toContainText(
      "can't draw the island in 3D"
    );
  });
});

test.describe("field note", () => {
  const fixRandom = (page: Page, value: number) =>
    page.addInitScript((r) => {
      Math.random = () => r;
    }, value);

  test("the home page shows one note from the pool, away from the footer", async ({
    page,
  }) => {
    await page.goto("/?occasion=none");
    const note = page.locator("[data-field-note]");
    await expect(note).toBeVisible();
    expect(FIELD_NOTES).toContain(
      (await note.locator(".field-note-text").textContent()) ?? ""
    );
    await expect(page.locator("footer [data-field-note]")).toHaveCount(0);
  });

  test("other pages have no note, and do not download the notes", async ({
    page,
  }) => {
    const scripts: Promise<string>[] = [];
    page.on("response", (response) => {
      if (response.url().endsWith(".js")) scripts.push(response.text());
    });
    await page.goto("/now");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("[data-field-note]")).toHaveCount(0);
    const note = FIELD_NOTES[0] as string;
    for (const body of await Promise.all(scripts)) {
      expect(body).not.toContain(note);
    }
  });

  test("without JavaScript it stays empty and hidden", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("[data-field-note]")).toBeHidden();
    await expect(page.locator(".field-note-text")).toHaveText("");
    await context.close();
  });

  test("the next visit in a session shows a different note", async ({
    page,
  }) => {
    await fixRandom(page, 0);
    await page.goto("/?occasion=none");
    const first = await page.locator(".field-note-text").textContent();
    await page.goto("/now");
    await page.goto("/?occasion=none");
    const second = await page.locator(".field-note-text").textContent();
    expect(second).not.toBe(first);
  });

  // On an occasion the note is that day's line, so those are measured too.
  const ALL_NOTES = [...FIELD_NOTES, ...Object.values(OCCASION_LINES)];

  for (const width of [320, 340, 360, 390, 768, 1280]) {
    test(`filling it in moves nothing at ${width}px, whichever note it is`, async ({
      browser,
    }) => {
      const top = (page: Page) =>
        page
          .locator("#projects")
          .evaluate((el) => el.getBoundingClientRect().top + scrollY);
      const viewport = { width, height: 900 };

      const bare = await browser.newContext({
        viewport,
        javaScriptEnabled: false,
      });
      const barePage = await bare.newPage();
      await barePage.goto("/");
      const before = await top(barePage);
      await bare.close();

      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.goto("/");
      await expect(page.locator("[data-field-note]")).toBeVisible();
      const tops = await page.evaluate((notes) => {
        const text = document.querySelector(".field-note-text");
        const section = document.querySelector("#projects");
        if (!text || !section) return [];
        return notes.map((note) => {
          text.textContent = note;
          return section.getBoundingClientRect().top + scrollY;
        });
      }, ALL_NOTES);
      expect(tops).toHaveLength(ALL_NOTES.length);
      for (const t of tops) expect(Math.abs(t - before)).toBeLessThan(0.5);
      await context.close();
    });
  }
});

test.describe("search", () => {
  test("Pagefind loads only when the search box is used, and keeps what was typed", async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.goto("/blog");
    await page.waitForLoadState("networkidle");
    expect(requests.filter((url) => url.includes("/pagefind/"))).toEqual([]);
    await expect(page.locator("pagefind-searchbox")).toHaveCount(0);

    const stand = page.getByRole("searchbox", { name: "Search writing" });
    await stand.focus();
    await page.keyboard.type("sum");
    const input = page.locator("input.pf-searchbox-input");
    await expect(input).toBeFocused();
    await page.keyboard.type("mer");
    await expect(input).toHaveValue("summer");
    await expect(stand).toHaveCount(0);
    await expect(
      page.locator(".pf-searchbox-dropdown mark").first()
    ).toBeVisible();
  });

  test("without JavaScript the search box stays out of the way", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/blog");
    await expect(page.locator("[data-search-stand]")).toBeHidden();
    await expect(page.locator(".post-title").first()).toBeVisible();
    await context.close();
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`results with highlighted matches pass axe in ${colorScheme}`, async ({
      browser,
    }) => {
      const context = await browser.newContext({ colorScheme });
      const page = await context.newPage();
      await page.goto("/blog");
      await page.getByRole("searchbox", { name: "Search writing" }).click();
      await page.locator("input.pf-searchbox-input").fill("summer");
      await expect(
        page.locator(".pf-searchbox-dropdown mark").first()
      ).toBeVisible();
      expect(await scan(page)).toEqual([]);
      await context.close();
    });
  }
});

test.describe("link previews", () => {
  test("every page has a large social image that resolves", async ({
    request,
  }) => {
    for (const path of PAGES) {
      const html = await (await request.get(path)).text();
      const image = html.match(
        /<meta property="og:image" content="([^"]*)"/
      )?.[1];
      expect(image, `${path} og:image`).toMatch(/^https:\/\/.+\/og\/.+\.png$/);
      expect(html, `${path} twitter:card`).toContain(
        '<meta name="twitter:card" content="summary_large_image"'
      );
      const response = await request.get(new URL(image ?? "").pathname);
      expect(response.status(), `${path} image status`).toBe(200);
      expect(response.headers()["content-type"], `${path} image type`).toBe(
        "image/png"
      );
    }
  });

  test("the 404 page claims no address of its own", async ({ page }) => {
    await page.goto("/this-page-does-not-exist");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
  });
});

test.describe("agent-readable copies", () => {
  test("a post links its Markdown copy, which resolves", async ({
    page,
    request,
  }) => {
    await page.goto("/blog/age-of-empires-ii");
    const href = await page
      .locator('link[rel="alternate"][type="text/markdown"][href$=".md"]')
      .getAttribute("href");
    expect(href).toBe("/blog/age-of-empires-ii.md");
    const response = await request.get(href ?? "");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/markdown");
    expect(await response.text()).toMatch(/^# .+\n\n> /);
  });

  test("every page points to llms.txt from its head, not its footer", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.locator('head link[rel="alternate"][href="/llms.txt"]')
    ).toHaveAttribute("type", "text/markdown");
    await expect(page.locator('footer a[href="/llms.txt"]')).toHaveCount(0);
  });

  test("a page answers Accept: text/markdown with its Markdown copy", async ({
    request,
  }) => {
    for (const path of ["/", "/now", "/blog", "/blog/age-of-empires-ii"]) {
      const response = await request.get(path, {
        headers: { Accept: "text/markdown" },
      });
      expect(response.status(), path).toBe(200);
      expect(response.headers()["content-type"], path).toContain(
        "text/markdown"
      );
      expect(response.headers().vary, path).toContain("Accept");
      expect(await response.text(), path).toMatch(/^# /);
    }
  });

  test("redirects and trailing slashes still redirect", async ({ request }) => {
    for (const [from, to] of [
      ["/1999", "/"],
      ["/blog/local-elections-4-november", "/blog"],
      ["/now/", "/now"],
    ]) {
      const response = await request.get(from, { maxRedirects: 0 });
      expect([301, 302, 307, 308], from).toContain(response.status());
      expect(response.headers().location, from).toBe(to);
    }
  });

  test("the health check and unknown paths still answer", async ({
    request,
  }) => {
    expect((await request.get("/health")).status()).toBe(200);
    expect((await request.get("/no-such-page")).status()).toBe(404);
  });

  test("the same URL still serves HTML to a browser", async ({ request }) => {
    const response = await request.get("/now", {
      headers: { Accept: "text/html,application/xhtml+xml" },
    });
    expect(response.headers()["content-type"]).toContain("text/html");
    expect(response.headers().vary).toContain("Accept");
  });

  test("llms.txt links the copies and llms-full.txt holds the posts", async ({
    request,
  }) => {
    const index = await (await request.get("/llms.txt")).text();
    expect(index).toContain("/blog/age-of-empires-ii.md)");
    expect(index).toContain("/llms-full.txt)");
    const full = await request.get("/llms-full.txt");
    expect(full.status()).toBe(200);
    expect(await full.text()).toContain("## ");
  });
});

test.describe("accessibility scans", () => {
  for (const colorScheme of ["light", "dark"] as const) {
    for (const width of [320, 1280]) {
      test.describe(`${colorScheme} at ${width}px`, () => {
        test.use({ colorScheme, viewport: { width, height: 900 } });

        for (const path of PAGES) {
          test(`axe finds nothing on ${path}`, async ({ page }) => {
            await page.goto(path);
            expect(await scan(page), path).toEqual([]);
          });
        }
      });
    }
  }
});

test.describe("share and copy controls", () => {
  interface Stubs {
    coarse: boolean;
    share?: "resolve" | "abort" | "fail";
    clipboard: "resolve" | "reject";
  }

  /** Replaces the share sheet, the clipboard and the pointer query before the page's scripts run. */
  const stub = (page: Page, options: Stubs) =>
    page.addInitScript((o) => {
      const calls: { share: unknown[]; clipboard: string[] } = {
        share: [],
        clipboard: [],
      };
      Object.defineProperty(window, "__calls", { value: calls });
      const matchMedia = window.matchMedia.bind(window);
      window.matchMedia = (query: string) =>
        query === "(pointer: coarse)"
          ? matchMedia(o.coarse ? "all" : "not all")
          : matchMedia(query);
      Object.defineProperty(navigator, "canShare", {
        value: () => o.share !== undefined,
        configurable: true,
      });
      Object.defineProperty(navigator, "share", {
        value: async (data: unknown) => {
          calls.share.push(data);
          if (o.share === "abort") throw new DOMException("", "AbortError");
          if (o.share === "fail") throw new DOMException("", "NotAllowedError");
        },
        configurable: true,
      });
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => {
            calls.clipboard.push(text);
            if (o.clipboard === "reject") throw new Error("denied");
          },
        },
        configurable: true,
      });
    }, options);

  const calls = (page: Page) =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __calls: { share: unknown[]; clipboard: string[] };
          }
        ).__calls
    );

  const POST = "/blog/geolint";

  test("the native share sheet is used on a touch screen and nothing else happens", async ({
    page,
  }) => {
    await stub(page, { coarse: true, share: "resolve", clipboard: "resolve" });
    await page.goto(POST);
    const button = page.getByRole("button", { name: "Share this post" });
    await button.click();
    await expect.poll(async () => (await calls(page)).share).toHaveLength(1);
    const shared = (await calls(page)).share[0] as {
      title: string;
      url: string;
    };
    expect(shared.url).toContain(POST);
    expect(shared.title).not.toBe("");
    expect((await calls(page)).clipboard).toEqual([]);
    await expect(button).toHaveText("Share");
    await expect(page.locator("[data-copy-status]")).toHaveText("");
  });

  test("dismissing the share sheet is left alone", async ({ page }) => {
    await stub(page, { coarse: true, share: "abort", clipboard: "resolve" });
    await page.goto(POST);
    const button = page.getByRole("button", { name: "Share this post" });
    await button.click();
    await expect.poll(async () => (await calls(page)).share).toHaveLength(1);
    // The handler has settled once the button answers a second press.
    await button.click();
    await expect.poll(async () => (await calls(page)).share).toHaveLength(2);
    expect((await calls(page)).clipboard).toEqual([]);
    await expect(button).toHaveText("Share");
    await expect(page.locator("[data-copy-status]")).toHaveText("");
  });

  test("a share sheet that errors falls back to copying the link", async ({
    page,
  }) => {
    await stub(page, { coarse: true, share: "fail", clipboard: "resolve" });
    await page.goto(POST);
    const button = page.getByRole("button", { name: "Share this post" });
    await button.click();
    await expect(button).toHaveText("Copied!");
    expect((await calls(page)).clipboard).toHaveLength(1);
    await expect(page.locator("[data-copy-status]")).toHaveText("Copied!");
  });

  test("a mouse copies the link, announces it and resets the label", async ({
    page,
  }) => {
    await page.clock.install();
    await stub(page, { coarse: false, share: "resolve", clipboard: "resolve" });
    await page.goto(POST);
    const button = page.getByRole("button", { name: "Share this post" });
    await button.click();
    await expect(button).toHaveText("Copied!");
    await expect(page.locator("[data-copy-status]")).toHaveText("Copied!");
    const { clipboard, share } = await calls(page);
    expect(share).toEqual([]);
    expect(clipboard).toHaveLength(1);
    expect(clipboard[0]).toContain(POST);
    await page.clock.runFor(2000);
    await expect(button).toHaveText("Share");
  });

  test("a refused clipboard says Failed and announces it", async ({ page }) => {
    await stub(page, { coarse: false, clipboard: "reject" });
    await page.goto(POST);
    const button = page.getByRole("button", { name: "Share this post" });
    await button.click();
    await expect(button).toHaveText("Failed");
    await expect(page.locator("[data-copy-status]")).toHaveText("Failed");
  });

  test("a refused clipboard makes a code block say Failed and announces it", async ({
    page,
  }) => {
    await stub(page, { coarse: false, clipboard: "reject" });
    await page.goto("/projects/mapcairn");
    const button = page
      .locator(".code-block")
      .first()
      .getByRole("button", { name: "Copy code" });
    await button.click();
    await expect(button).toHaveText("Failed");
    await expect(page.locator("[data-copy-status]")).toHaveText("Failed");
  });
});
