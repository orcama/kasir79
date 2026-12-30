import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { jakartaToday } from "@/lib/report";
import { getSalesReport } from "@/server/services/laporan-service";
import { createSale, voidSale } from "@/server/services/sale-service";
import { newKey, resetDb, seedBasics, seedSelling, setBalance, type Ctx } from "./helpers";

let ctx: Ctx;

async function makeProduct(sku: string, name: string, categoryId: string | null, price: number) {
  const product = await prisma.product.create({
    data: {
      sku,
      name,
      kind: "FINISHED_GOOD",
      categoryId,
      baseUnitId: ctx.fries.baseUnitId,
      sellingPrice: price,
    },
  });
  await setBalance(ctx, product.id, 100, 1000);
  return product;
}

async function sell(items: Array<{ productId: string; quantity: number }>) {
  return createSale({ idempotencyKey: newKey(), items, paymentMethod: "QRIS" }, ctx.owner.id);
}

async function report() {
  const today = jakartaToday();
  return getSalesReport(today, today, "day");
}

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  await seedSelling(ctx);
});

describe("produk terlaris per kategori", () => {
  it("mengelompokkan per kategori dan mengurutkan menurut jumlah porsi", async () => {
    const snack = await prisma.category.create({ data: { name: "Snack" } });
    const minuman = await prisma.category.create({ data: { name: "Minuman" } });
    const keripik = await makeProduct("PJ-KERIPIK", "Keripik", snack.id, 3000);
    const kacang = await makeProduct("PJ-KACANG", "Kacang", snack.id, 9000);
    const teh = await makeProduct("PJ-TEH-K", "Teh", minuman.id, 5000);

    await sell([
      { productId: keripik.id, quantity: 5 },
      { productId: kacang.id, quantity: 2 },
      { productId: teh.id, quantity: 3 },
    ]);

    const r = await report();
    const s = r.topByCategory.find((c) => c.category === "Snack")!;
    // Kacang omzetnya lebih besar, tetapi Keripik terjual lebih banyak.
    expect(s.products.map((p) => p.name)).toEqual(["Keripik", "Kacang"]);
    expect(s.products[0].quantity).toBe(5);
    expect(s.totalQuantity).toBe(7);

    const m = r.topByCategory.find((c) => c.category === "Minuman")!;
    expect(m.products).toHaveLength(1);
    expect(m.products[0].revenue).toBe(15000);
  });

  it("tidak menghitung transaksi yang dibatalkan", async () => {
    const minuman = await prisma.category.create({ data: { name: "Minuman" } });
    const teh = await makeProduct("PJ-TEH-V", "Teh", minuman.id, 5000);

    const sale = await sell([{ productId: teh.id, quantity: 3 }]);
    await voidSale(sale.id, "salah pesan", ctx.owner.id);

    const r = await report();
    expect(r.topByCategory.find((c) => c.category === "Minuman")).toBeUndefined();
  });

  it("menaruh produk tanpa kategori di akhir", async () => {
    const snack = await prisma.category.create({ data: { name: "Snack" } });
    const minuman = await prisma.category.create({ data: { name: "Minuman" } });
    const a = await makeProduct("PJ-A", "Produk A", snack.id, 1000);
    const b = await makeProduct("PJ-B", "Produk B", minuman.id, 1000);
    const c = await makeProduct("PJ-C", "Produk C", null, 1000);

    await sell([
      { productId: a.id, quantity: 1 },
      { productId: b.id, quantity: 1 },
      { productId: c.id, quantity: 9 },
    ]);

    const r = await report();
    expect(r.topByCategory.map((x) => x.category)).toEqual(["Minuman", "Snack", "Tanpa kategori"]);
  });

  it("menampilkan paling banyak lima produk per kategori", async () => {
    const snack = await prisma.category.create({ data: { name: "Snack" } });
    const lines: Array<{ productId: string; quantity: number }> = [];
    for (let i = 1; i <= 6; i++) {
      const p = await makeProduct(`PJ-S${i}`, `Snack ${i}`, snack.id, 1000);
      lines.push({ productId: p.id, quantity: i });
    }
    await sell(lines);

    const s = (await report()).topByCategory.find((c) => c.category === "Snack")!;
    expect(s.products).toHaveLength(5);
    expect(s.products.map((p) => p.name)).not.toContain("Snack 1");
    expect(s.products[0].name).toBe("Snack 6");
    expect(s.totalQuantity).toBe(21);
  });
});