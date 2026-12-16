import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: 0,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "node ../server/tests/e2e/start-test-api.js",
      url: "http://127.0.0.1:4001/api/health",
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        ADMIN_TOKEN: "e2e-only-admin-token",
      },
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 4173",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: false,
      env: {
        VITE_API_URL: "http://127.0.0.1:4001",
      },
    },
  ],
});
