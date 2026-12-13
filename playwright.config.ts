import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 8788);
const isCI = Boolean(process.env.CI);
// One preview server serves every worker, and the island tests draw WebGL in software, so a few workers beat one per core.
const workers = Number(process.env.E2E_WORKERS ?? (isCI ? 2 : 4));

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers,
  expect: { timeout: 10_000 },
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
    actionTimeout: 10_000,
    // For a machine whose pre-installed Chromium is not the build this Playwright version downloads.
    launchOptions: { executablePath: process.env.E2E_CHROMIUM_PATH },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // --ignore-lock keeps `astro preview` in the foreground: run by an AI agent it otherwise detaches and Playwright sees it exit.
    command: `pnpm run preview --port ${PORT} --host 127.0.0.1 --ignore-lock`,
    url: `http://127.0.0.1:${PORT}/`,
    // A built server can be stale or belong to another run, so one already on the port is an error.
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
