import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "Laptop 1280px", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 760 } } },
    { name: "Desktop 1440px", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "Tablet 768px", use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 } } },
    { name: "Mobile iPhone 390px", use: { ...devices["iPhone 14"], viewport: { width: 390, height: 844 } } },
    { name: "Small Mobile 320px", use: { viewport: { width: 320, height: 640 } } },
  ],
});
