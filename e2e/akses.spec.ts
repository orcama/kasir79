import { test, expect, login, tryLogin } from "./support/test";
import { runSql } from "./support/db";

test("password salah menampilkan pesan dan tetap di halaman masuk", async ({ page }) => {
  await tryLogin(page, "kasir", "salah-salah");
  await expect(page.getByText(/Nama pengguna atau kata sandi salah/)).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("setiap peran masuk ke areanya sendiri", async ({ page }) => {
  const homes: [string, RegExp][] = [
    ["owner", /\/owner/],
    ["gudang", /\/gudang/],
    ["kasir", /\/kasir/],
  ];
  for (const [username, home] of homes) {
    await login(page, username);
    await expect(page).toHaveURL(home);
    await page.context().clearCookies();
  }
});

test("kasir dan admin gudang tidak bisa membuka area yang bukan haknya", async ({ page }) => {
  await login(page, "kasir");
  await expect(page).toHaveURL(/\/kasir/);
  await page.goto("/gudang");
  await expect(page).toHaveURL(/\/kasir/);
  await page.goto("/owner");
  await expect(page).toHaveURL(/\/kasir/);

  await page.context().clearCookies();

  await login(page, "gudang");
  await expect(page).toHaveURL(/\/gudang/);
  await page.goto("/owner");
  await expect(page).toHaveURL(/\/gudang/);
});

test("akun yang dinonaktifkan langsung dikeluarkan di klik berikutnya", async ({ page }) => {
  await login(page, "kasir");
  await expect(page).toHaveURL(/\/kasir/);

  // Disimulasikan seperti Pemilik menonaktifkan akun saat kasir masih membuka halaman.
  await runSql(`UPDATE users SET "isActive" = false WHERE username = $1`, ["kasir"]);

  await page.goto("/kasir");
  await expect(page).toHaveURL(/\/login\?.*berakhir=1/);
  await expect(page.getByText(/Akun Anda tidak aktif/)).toBeVisible();
});