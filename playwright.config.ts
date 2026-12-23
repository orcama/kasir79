import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

const testDb = process.env.TEST_DATABASE_URL;
// Tes ini mengosongkan semua tabel, jadi hanya boleh jalan di database khusus tes.
if (!testDb || !/\/[^/?]*_test(\?.*)?$/.test(testDb)) {
  throw new Error("TEST_DATABASE_URL harus ada dan namanya berakhiran _test");
}

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1, // semua tes memakai satu database, jadi dijalankan satu per satu
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm exec next build && pnpm exec next start -p ${PORT}`,
    url: `${BASE_URL}/login`,
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      E2E_BUILD: "1",
      DATABASE_URL: testDb,
      AUTH_URL: BASE_URL,
      AUTH_TRUST_HOST: "true",
    },
  },
});