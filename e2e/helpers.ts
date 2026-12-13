import { expect, type Page, test } from "@playwright/test";

/** Asks for a WebGL 2 context and lets it go again, so the probe leaves none behind. */
export async function hasWebgl(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return context !== null;
  });
}

/**
Gates a test that draws with WebGL. Software rendering is slow, so the test
gets triple time. CI's Chromium has WebGL, so a missing context there is a
failure; on a machine without one the test is skipped.
*/
export async function requireWebgl(page: Page): Promise<void> {
  test.slow();
  const webgl = await hasWebgl(page);
  if (process.env.CI) {
    expect(webgl, "CI's Chromium must have WebGL 2").toBe(true);
  } else {
    test.skip(!webgl, "this browser has no WebGL 2");
  }
}
