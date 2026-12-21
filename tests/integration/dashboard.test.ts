import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { dayStart, jakartaToday } from "@/lib/report";
import { prisma } from "@/lib/prisma";
import { getDashboard } from "@/server/services/report-service";
import { createSale, voidSale } from "@/server/services/sale-service";
import { type Ctx, newKey, resetDb, seedBasics, seedSelling, setBalance, stockUp } from "./helpers";

let ctx: Ctx;
let sell: Awaited<ReturnType<typeof seedSelling>>;

function sellTwo() {
  return createSale(
    {
      idempotencyKey: newKey(),
      items: [{ productId: ctx.fries.id, quantity: 2 }],
      paymentMethod: "CASH",
      amountReceived: 30000,
      paymentNote: undefined,
    },
    sell.cashier.id,
  );
}

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  sell = await seedSelling(ctx);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("dashboard pemilik", () => {
  it("meringkas penjualan hari ini beserta laba kotor", async () => {
    await sellTwo();

    const d = await getDashboard();
    expect(d.revenue).toBe(30000);
    expect(d.transactionCount).toBe(1);
    expect(d.voidedCount).toBe(0);
    // 30.000 dikurangi HPP 6.625
    expect(d.grossProfit).toBe(23375);
  });

  it("transaksi yang dibatalkan tidak dihitung sebagai pendapatan", async () => {
    const sale = await sellTwo();
    await voidSale(sale.id, "Salah pesan", ctx.owner.id);

    const d = await getDashboard();
    expect(d.revenue).toBe(0);
    expect(d.transactionCount).toBe(0);
    expect(d.voidedCount).toBe(1);
    expect(d.grossProfit).toBe(0);
  });

  it("menampilkan produk terlaris dalam 30 hari", async () => {
    await sellTwo();
    await sellTwo();

    const d = await getDashboard();
    expect(d.topProducts).toHaveLength(1);
    expect(d.topProducts[0].name).toBe("Kentang Goreng");
    expect(d.topProducts[0].quantity).toBe(4);
    expect(d.topProducts[0].revenue).toBe(60000);
  });

  it("mengelompokkan grafik menurut WIB, bukan UTC", async () => {
    const sale = await sellTwo();
    const today = jakartaToday();
    // 00:30 WIB hari ini = 17:30 UTC kemarin
    await prisma.sale.update({
      where: { id: sale.id },
      data: { createdAt: new Date(dayStart(today).getTime() + 30 * 60 * 1000) },
    });

    const d = await getDashboard();
    expect(d.revenue).toBe(30000);

    expect(d.daily).toHaveLength(30);
    expect(d.daily[29].key).toBe(today);
    expect(d.daily[29].total).toBe(30000);
    expect(d.daily[28].total).toBe(0);

    expect(d.monthly).toHaveLength(12);
    expect(d.monthly[11].key).toBe(today.slice(0, 7));
    expect(d.monthly[11].total).toBe(30000);
  });

  it("stok menipis hanya untuk barang yang punya stok minimum", async () => {
    // Kentang: minimum 10, stok 5. Kentang siap masak: tanpa minimum, stok 8.
    await setBalance(ctx, ctx.potato.id, 5, 15000);

    const d = await getDashboard();
    expect(d.lowStock.map((s) => s.name)).toEqual(["Kentang"]);
  });

  it("aktivitas gudang tidak memuat penjualan", async () => {
    await stockUp(ctx, 10);
    await sellTwo();

    const d = await getDashboard();
    expect(d.activity.length).toBeGreaterThan(0);
    expect(d.activity.every((a) => a.type !== "SALE_OUT" && a.type !== "SALE_VOID_IN")).toBe(true);
    expect(d.activity.some((a) => a.type === "PURCHASE_IN")).toBe(true);
  });
});