import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build in the installed Google Chrome (channel "chrome").
 * E2E_SUPABASE=1 adds the full sign-up and onboarding flow against a local Supabase stack (CI).
 */
const port = Number(process.env.E2E_PORT ?? 3100);
const host = process.env.E2E_HOST ?? "localhost";
const baseURL = `http://${host}:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL, channel: "chrome", trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" } },
    { name: "desktop", use: { viewport: { width: 1280, height: 900 }, channel: "chrome" } },
  ],
  webServer: {
    command: `pnpm start --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
