import { defineConfig, devices } from "@playwright/test";

const previewUrl = "http://127.0.0.1:4175";

export default defineConfig({
  testDir: "./e2e",
  workers: 2,
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  use: {
    baseURL: previewUrl,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run build && npm run preview -- --host 127.0.0.1 --port 4175 --strictPort",
    url: previewUrl,
  },
});
