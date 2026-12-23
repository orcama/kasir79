import { test, expect, login } from "./support/test";
import { seedAirMineral } from "./support/db";

test("kasir menjual Air Mineral, stok berkurang, dan melebihi stok ditolak", async ({ page }) => {
  seedAirMineral(); // stok awal: 3 botol

  await login(page, "kasir");
  await expect(page).toHaveURL(/\/kasir/);

  // Kartu menu di sebelah kiri, namanya berisi nama, harga, dan sisa stok.
  const menu = page.getByRole("button", { name: /^Air Mineral Rp/ });
  await expect(menu).toContainText("Sisa 3");

  // Jual 2 botol, bayar uang pas.
  await menu.click();
  await menu.click();
  await page.getByRole("button", { name: /Bayar/ }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/Rp\s*10\.000/).first()).toBeVisible();
  await dialog.getByRole("button", { name: "Tunai" }).click();
  await dialog.getByRole("button", { name: "Uang pas" }).click();
  await dialog.getByRole("button", { name: "Selesai" }).click();

  await expect(page.getByText("Pembayaran berhasil")).toBeVisible();
  await expect(page.getByText(/INV-\d{8}-0001/)).toBeVisible();

  // Setelah transaksi baru, layar harus sudah tahu sisa stok tinggal 1.
  await page.getByRole("button", { name: "Transaksi baru" }).click();
  await expect(menu).toContainText("Sisa 1");

  // Menambah 2 botol padahal sisa 1 harus ditolak dengan peringatan.
  await menu.click();
  await menu.click();
  await expect(page.getByText(/hanya cukup untuk 1 porsi/)).toBeVisible();
});