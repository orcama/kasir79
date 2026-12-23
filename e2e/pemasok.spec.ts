import { test, expect, login, openDetails } from "./support/test";

test("pemasok baru tersimpan dan nama yang sama ditolak", async ({ page }) => {
  await login(page, "gudang");
  await page.goto("/gudang/pemasok");

  let form = await openDetails(page, "Tambah pemasok");
  await form.getByLabel("Nama pemasok").fill("Toko Maju");
  await form.getByLabel("Nama pemasok").press("Enter");
  await expect(page.getByText("Toko Maju", { exact: true }).first()).toBeVisible();

  form = await openDetails(page, "Tambah pemasok");
  await form.getByLabel("Nama pemasok").fill("Toko Maju");
  await form.getByLabel("Nama pemasok").press("Enter");
  await expect(page.getByText(/Pemasok Toko Maju sudah ada/)).toBeVisible();
});