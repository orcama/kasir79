import { test, expect, login, openDetails, todayJakarta } from "./support/test";

test("biaya yang dicatat Pemilik muncul di Laporan Keuangan", async ({ page }) => {
  await login(page, "owner");
  await page.goto("/owner/biaya");

  const form = await openDetails(page, "Catat biaya baru");
  await form.getByLabel("Tanggal").fill(todayJakarta());
  await form.getByLabel("Keterangan").fill("Sewa gudang Desember");
  await form.getByLabel("Jumlah (Rp)").fill("1500000");
  await form.getByRole("button", { name: "Catat biaya", exact: true }).click();

  await expect(page.getByText("Sewa gudang Desember").first()).toBeVisible();

  await page.goto("/owner/laporan");
  await page.getByText("Keuangan", { exact: true }).first().click();
  await expect(page.getByText(/Biaya operasional/i).first()).toBeVisible();
  await expect(page.getByText(/Rp\s*1\.500\.000/).first()).toBeVisible();
  await expect(page.getByText(/Laba bersih/i).first()).toBeVisible();
});