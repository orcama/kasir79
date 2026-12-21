import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/server/services/product-service";
import { createSale, voidSale } from "@/server/services/sale-service";
import { type Ctx, balanceOf, newKey, resetDb, seedBasics, seedSelling } from "./helpers";

let ctx: Ctx;
let sell: Awaited<ReturnType<typeof seedSelling>>;
let saleId: string;

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  sell = await seedSelling(ctx);

  const sale = await createSale(
    {
      idempotencyKey: newKey(),
      items: [{ productId: ctx.fries.id, quantity: 2 }],
      paymentMethod: "CASH",
      amountReceived: 30000,
      paymentNote: undefined,
    },
    sell.cashier.id,
  );
  saleId = sale.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("pembatalan transaksi", () => {
  it("Pemilik membatalkan: stok kembali, transaksi tidak dihapus, dan tercatat", async () => {
    await voidSale(saleId, "Salah pesan", ctx.owner.id);

    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("8");
    expect((await balanceOf(sell.kemasan.id, ctx.warehouse.id)).quantity).toBe("100");

    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    expect(sale.status).toBe("VOIDED");
    expect(sale.voidReason).toBe("Salah pesan");
    expect(sale.voidedById).toBe(ctx.owner.id);
    expect(await prisma.saleItem.count()).toBe(1);

    expect(await prisma.stockMovement.count({ where: { type: "SALE_OUT" } })).toBe(2);
    expect(await prisma.stockMovement.count({ where: { type: "SALE_VOID_IN" } })).toBe(2);
    expect(await prisma.auditLog.count({ where: { action: "SALE_VOID" } })).toBe(1);
  });

  it("menolak pembatalan kedua dan stok tidak bertambah dua kali", async () => {
    await voidSale(saleId, "Salah pesan", ctx.owner.id);

    await expect(voidSale(saleId, "Coba lagi", ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("8");
  });

  it("Kasir tanpa izin ditolak", async () => {
    await expect(voidSale(saleId, "Salah pesan", sell.cashier.id)).rejects.toBeInstanceOf(ServiceError);

    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    expect(sale.status).toBe("COMPLETED");
    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("7.7");
  });

  it("Kasir yang diberi izin boleh membatalkan", async () => {
    await prisma.user.update({ where: { id: sell.cashier.id }, data: { canVoidSales: true } });

    await voidSale(saleId, "Pelanggan batal", sell.cashier.id);

    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    expect(sale.status).toBe("VOIDED");
  });

  it("Admin Gudang tidak boleh membatalkan, dan alasan wajib diisi", async () => {
    await expect(voidSale(saleId, "Salah pesan", ctx.user.id)).rejects.toBeInstanceOf(ServiceError);
    await expect(voidSale(saleId, "  ", ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);

    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    expect(sale.status).toBe("COMPLETED");
  });
});