import { defineConfig, devices } from "@playwright/test";
import { TEST_DATABASE_URL } from "./tests/test-database";

const PORT = 3100;

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1, // les parcours partagent la même base
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Base de test remise à neuf, puis l'application compilée comme en production
    command: `npx prisma migrate deploy && npx prisma db seed && npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    timeout: 180_000,
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      SESSION_SECRET: "secret-utilise-uniquement-par-les-tests",
    },
  },
});
