// Browser tests for the page. They run the real server in demo mode
// (FORCE_DEMO=1), so they need no API keys and spend nothing, and they use
// the Chrome already installed on this machine.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: { baseURL: "http://localhost:3123", channel: "chrome", headless: true },
  webServer: {
    command: "node server/index.js",
    url: "http://localhost:3123/api/health",
    env: { PORT: "3123", FORCE_DEMO: "1" },
    reuseExistingServer: false,
  },
});
