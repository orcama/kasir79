import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { addDays, dayStart, jakartaToday } from "@/lib/report";
import {
  getFinanceReport,
  getProductionReport,
  getSalesReport,
  getWarehouseReport,
} from "@/server/services/laporan-service";
import { createSale, voidSale } from "@/server/services/sale-service";
import { type Ctx, newKey, resetDb, seedBasics, seedSelling } from "./helpers";

let ctx: Ctx;
let sell: Awaited<ReturnType<typeof seedSelling>>;
const today = () => jakartaToday();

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

async function makePurchase(totalCost: number) {
  const supplier = await prisma.supplier.create({ data: { name: "Toko Maju" } });
  return prisma.purchase.create({
    data: {
      supplierId: supplier.id,
      date: new Date(),
      totalCost,
      idempotencyKey: newKey(),
      createdById: ctx.user.id,
    },
  });
}

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  sell = await seedSelling(ctx);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("laporan penjualan", () => {
  it("meringkas pendapatan, HPP, metode bayar, dan produk terlaris", async () => {
    await sellTwo();

    const r = await getSalesReport(today(), today(), "day");
    expect(r.revenue).toBe(30000);
    expect(r.count).toBe(1);
    expect(r.average).toBe(30000);
    expect(r.cost).toBe(6625);
    expect(r.grossProfit).toBe(23375);
    expect(r.byMethod).toEqual([{ method: "CASH", count: 1, total: 30000 }]);
    expect(r.topProducts[0]).toMatchObject({ name: "Kentang Goreng", quantity: 2, profit: 23375 });
    expect(r.series).toHaveLength(1);
    expect(r.series[0].total).toBe(30000);
  });

  it("transaksi dibatalkan tidak dihitung sebagai pendapatan", async () => {
    const made = await sellTwo();
    await voidSale(made.id, "Salah pesan", ctx.owner.id);

    const r = await getSalesReport(today(), today(), "day");
    expect(r.revenue).toBe(0);
    expect(r.count).toBe(0);
    expect(r.voidedCount).toBe(1);
    expect(r.voidedAmount).toBe(30000);
  });

  it("hanya memuat transaksi di dalam rentang tanggal WIB", async () => {
    const made = await sellTwo();
    const tenDaysAgo = addDays(today(), -10);
    await prisma.sale.update({
      where: { id: made.id },
      data: { createdAt: new Date(dayStart(tenDaysAgo).getTime() + 60 * 60 * 1000) },
    });

    expect((await getSalesReport(addDays(today(), -3), today(), "day")).revenue).toBe(0);

    const weekly = await getSalesReport(tenDaysAgo, today(), "week");
    expect(weekly.revenue).toBe(30000);
    expect(weekly.series.reduce((sum, p) => sum + p.total, 0)).toBe(30000);
  });
});

describe("laporan keuangan", () => {
  it("menghitung laba kotor, margin, dan pembelian", async () => {
    await sellTwo();
    await makePurchase(600000);

    const r = await getFinanceReport(today(), today());
    expect(r.revenue).toBe(30000);
    expect(r.cost).toBe(6625);
    expect(r.grossProfit).toBe(23375);
    expect(r.marginPct).toBe(77.9);
    expect(r.purchases).toBe(600000);
    expect(r.purchaseCount).toBe(1);
  });
});

describe("laporan gudang dan produksi", () => {
  it("gudang: bahan terbuang, jenis catatan, dan pembelian", async () => {
    await prisma.stockMovement.create({
      data: {
        productId: ctx.potato.id,
        warehouseId: ctx.warehouse.id,
        type: "WASTE",
        quantity: -1.5,
        createdById: ctx.user.id,
      },
    });
    await makePurchase(600000);

    const r = await getWarehouseReport(today(), today());
    expect(r.waste[0]).toMatchObject({ name: "Kentang", quantity: 1.5, count: 1 });
    expect(r.movementsByType.find((t) => t.type === "WASTE")?.count).toBe(1);
    expect(r.purchaseTotal).toBe(600000);
    expect(r.purchases).toHaveLength(1);
  });

  it("produksi: total biaya, susut, dan ringkasan per bahan", async () => {
    await prisma.productionBatch.create({
      data: {
        warehouseId: ctx.warehouse.id,
        inputProductId: ctx.potato.id,
        outputProductId: ctx.cooked.id,
        inputQty: 10,
        outputQty: 8,
        wasteQty: 2,
        inputCost: 150000,
        idempotencyKey: newKey(),
        createdById: ctx.user.id,
      },
    });

    const r = await getProductionReport(today(), today());
    expect(r.batchCount).toBe(1);
    expect(r.totalCost).toBe(150000);
    expect(r.pairs[0]).toMatchObject({ inputQty: 10, outputQty: 8, wasteQty: 2, wastePct: 20, inputCost: 150000 });
    expect(r.batches).toHaveLength(1);
  });
});