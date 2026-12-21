import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/server/services/product-service";
import { createProduction } from "@/server/services/production-service";
import { type Ctx, balanceOf, newKey, resetDb, seedBasics, stockUp } from "./helpers";

let ctx: Ctx;

function batchInput(inputQty: number, outputQty: number, key: string = newKey()) {
  return {
    inputProductId: ctx.potato.id,
    outputProductId: ctx.cooked.id,
    inputQty,
    outputQty,
    note: undefined,
    idempotencyKey: key,
  };
}

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  await stockUp(ctx, 40);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("pengolahan bahan", () => {
  it("mengurangi bahan, menambah hasil, dan mencatat susut", async () => {
    await createProduction(batchInput(10, 8), ctx.user.id);

    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("30");
    const cooked = await balanceOf(ctx.cooked.id, ctx.warehouse.id);
    expect(cooked.quantity).toBe("8");
    // 10 Kg x Rp 15.000 dibebankan ke 8 Kg hasil
    expect(cooked.avgCost).toBe("18750");

    const out = await prisma.stockMovement.findFirstOrThrow({ where: { type: "PRODUCTION_OUT" } });
    const waste = await prisma.stockMovement.findFirstOrThrow({ where: { type: "PRODUCTION_WASTE" } });
    const inn = await prisma.stockMovement.findFirstOrThrow({ where: { type: "PRODUCTION_IN" } });
    expect(out.productId).toBe(ctx.potato.id);
    expect(out.quantity.toString()).toBe("-8");
    expect(waste.productId).toBe(ctx.potato.id);
    expect(waste.quantity.toString()).toBe("-2");
    expect(inn.productId).toBe(ctx.cooked.id);
    expect(inn.quantity.toString()).toBe("8");

    const batch = await prisma.productionBatch.findFirstOrThrow();
    expect(batch.wasteQty.toString()).toBe("2");
    expect(batch.inputCost).toBe(150000);
  });

  it("menghitung HPP hasil dengan rata-rata bergerak", async () => {
    await createProduction(batchInput(10, 8), ctx.user.id);
    await createProduction(batchInput(10, 10), ctx.user.id);

    const cooked = await balanceOf(ctx.cooked.id, ctx.warehouse.id);
    expect(cooked.quantity).toBe("18");
    // (8 x 18.750 + 10 x 15.000) / 18
    expect(cooked.avgCost).toBe("16666.666667");
  });

  it("menolak hasil lebih besar dari bahan dan tidak mengubah apa pun", async () => {
    await expect(createProduction(batchInput(10, 12), ctx.user.id)).rejects.toBeInstanceOf(ServiceError);

    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("40");
    expect(await prisma.productionBatch.count()).toBe(0);
  });

  it("menolak jika stok bahan kurang dan tidak mengubah apa pun", async () => {
    await expect(createProduction(batchInput(50, 40), ctx.user.id)).rejects.toBeInstanceOf(ServiceError);

    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("40");
    expect(await prisma.productionBatch.count()).toBe(0);
    expect(
      await prisma.stockMovement.count({
        where: { type: { in: ["PRODUCTION_OUT", "PRODUCTION_WASTE", "PRODUCTION_IN"] } },
      }),
    ).toBe(0);
  });

  it("menolak bahan dan hasil dengan satuan dasar berbeda", async () => {
    const pcs = await prisma.unit.create({ data: { name: "Pcs", symbol: "pcs" } });
    const roti = await prisma.product.create({
      data: { sku: "BS-ROTI", name: "Roti", kind: "SEMI_FINISHED", baseUnitId: pcs.id },
    });

    await expect(
      createProduction({ ...batchInput(10, 8), outputProductId: roti.id }, ctx.user.id),
    ).rejects.toBeInstanceOf(ServiceError);
    expect(await prisma.productionBatch.count()).toBe(0);
  });

  it("menolak bahan dan hasil yang sama", async () => {
    await expect(
      createProduction({ ...batchInput(10, 8), outputProductId: ctx.potato.id }, ctx.user.id),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("mengirim dua kali dengan kunci yang sama hanya membuat satu pengolahan", async () => {
    const input = batchInput(10, 8, newKey());

    const first = await createProduction(input, ctx.user.id);
    const second = await createProduction(input, ctx.user.id);

    expect(second.id).toBe(first.id);
    expect(await prisma.productionBatch.count()).toBe(1);
    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("30");
  });

  it("dua pengolahan bersamaan tidak membuat stok negatif", async () => {
    // Buat baris saldo hasil lebih dulu agar kedua transaksi tidak berebut membuatnya.
    await createProduction(batchInput(1, 1), ctx.user.id);

    const results = await Promise.allSettled([
      createProduction(batchInput(30, 30), ctx.user.id),
      createProduction(batchInput(30, 30), ctx.user.id),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("9");
    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("31");
  });
});