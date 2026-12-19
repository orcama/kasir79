import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/server/services/product-service";
import { createPurchase } from "@/server/services/purchase-service";
import { type Ctx, balanceOf, newKey, purchaseInput, resetDb, seedBasics } from "./helpers";

let ctx: Ctx;

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("pembelian", () => {
  it("mengonversi satuan, menambah stok, dan mencatat Riwayat Stok", async () => {
    await createPurchase(
      purchaseInput(ctx, [{ unitId: ctx.dus.id, quantity: 2, unitPrice: 300000 }]),
      ctx.user.id,
    );

    const bal = await balanceOf(ctx.potato.id, ctx.warehouse.id);
    expect(bal.quantity).toBe("40");
    expect(bal.avgCost).toBe("15000");

    const moves = await prisma.stockMovement.findMany({ where: { productId: ctx.potato.id } });
    expect(moves).toHaveLength(1);
    expect(moves[0].type).toBe("PURCHASE_IN");
    expect(moves[0].quantity.toString()).toBe("40");
    expect(moves[0].createdById).toBe(ctx.user.id);

    const purchase = await prisma.purchase.findFirstOrThrow();
    expect(purchase.totalCost).toBe(600000);
  });

  it("menghitung HPP rata-rata bergerak pada pembelian berikutnya", async () => {
    await createPurchase(
      purchaseInput(ctx, [{ unitId: ctx.dus.id, quantity: 2, unitPrice: 300000 }]),
      ctx.user.id,
    );
    await createPurchase(
      purchaseInput(ctx, [{ unitId: ctx.kg.id, quantity: 1, unitPrice: 16000 }]),
      ctx.user.id,
    );

    const bal = await balanceOf(ctx.potato.id, ctx.warehouse.id);
    expect(bal.quantity).toBe("41");
    expect(bal.avgCost).toBe("15024.390244");
  });

  it("menolak satuan tanpa aturan konversi dan tidak mengubah apa pun", async () => {
    await expect(
      createPurchase(
        purchaseInput(ctx, [{ unitId: ctx.jeriken.id, quantity: 1, unitPrice: 50000 }]),
        ctx.user.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);

    expect(await prisma.purchase.count()).toBe(0);
    expect(await prisma.stockMovement.count()).toBe(0);
  });

  it("membatalkan seluruh pembelian jika satu baris tidak valid", async () => {
    await expect(
      createPurchase(
        purchaseInput(ctx, [
          { unitId: ctx.dus.id, quantity: 2, unitPrice: 300000 },
          { unitId: ctx.jeriken.id, quantity: 1, unitPrice: 50000 },
        ]),
        ctx.user.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);

    expect(await prisma.purchase.count()).toBe(0);
    expect(await prisma.supplier.count()).toBe(0);
    expect(await prisma.stockBalance.count()).toBe(0);
    expect(await prisma.stockMovement.count()).toBe(0);
  });

  it("mengirim dua kali dengan kunci yang sama hanya membuat satu pembelian", async () => {
    const key = newKey();
    const input = purchaseInput(ctx, [{ unitId: ctx.dus.id, quantity: 2, unitPrice: 300000 }], key);

    const first = await createPurchase(input, ctx.user.id);
    const second = await createPurchase(input, ctx.user.id);

    expect(second.id).toBe(first.id);
    expect(await prisma.purchase.count()).toBe(1);
    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("40");
  });
});