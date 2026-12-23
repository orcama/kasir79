import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { resetDatabase } from "./db";

export const PASSWORD = "password123";

// Data dikembalikan ke kondisi seed sebelum setiap tes.
export const test = base.extend<{ cleanDb: void }>({
  cleanDb: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      await resetDatabase();
      await use();
    },
    { auto: true },
  ],
});

export { expect };

/** Mengisi formulir masuk lalu menekan tombol, tanpa menunggu hasilnya (untuk tes gagal login). */
export async function tryLogin(page: Page, username: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Nama pengguna atau email").fill(username);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
}

/** Masuk, lalu menunggu sampai benar-benar keluar dari halaman login. */
export async function login(page: Page, username: string, password = PASSWORD) {
  await tryLogin(page, username, password);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 15_000 });
}

/** Membuka bagian lipat (details) berdasarkan tulisan judulnya, lalu mengembalikannya. */
export async function openDetails(page: Page, summaryText: string): Promise<Locator> {
  const details = page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: summaryText }) })
    .first();
  await details.evaluate((el) => {
    (el as HTMLDetailsElement).open = true;
  });
  return details;
}

/** Tanggal hari ini menurut WIB, format YYYY-MM-DD. */
export function todayJakarta(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}