import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/server/services/product-service";
import { createSale, type SaleInput } from "@/server/services/sale-service";
import { type Ctx, balanceOf, newKey, resetDb, seedBasics, seedSelling } from "./helpers";

let ctx: Ctx;
let sell: Awaited<ReturnType<typeof seedSelling>>;

function saleInput(
  items: SaleInput["items"],
  over: Partial<Pick<SaleInput, "paymentMethod" | "amountReceived" | "idempotencyKey">> = {},
): SaleInput {
  return {
    idempotencyKey: over.idempotencyKey ?? newKey(),
    items,
    paymentMethod: over.paymentMethod ?? "CASH",
    amountReceived: over.amountReceived,
    paymentNote: undefined,
  };
}

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  sell = await seedSelling(ctx);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("penjualan", () => {
  it("memotong bahan sesuai resep, mencatat snapshot, pembayaran, dan nomor struk", async () => {
    const sale = await createSale(
      saleInput([{ productId: ctx.fries.id, quantity: 2 }], { amountReceived: 50000 }),
      sell.cashier.id,
    );

    expect(sale.receiptNo).toMatch(/^INV-\d{8}-0001$/);
    expect(sale.totalAmount).toBe(30000);

    // 2 porsi = 0,3 Kg kentang siap masak dan 2 kemasan
    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("7.7");
    expect((await balanceOf(sell.kemasan.id, ctx.warehouse.id)).quantity).toBe("98");

    const moves = await prisma.stockMovement.findMany({ where: { type: "SALE_OUT" } });
    expect(moves).toHaveLength(2);
    expect(moves.every((m) => m.refType === "Sale" && m.refId === sale.id)).toBe(true);

    const item = await prisma.saleItem.findFirstOrThrow();
    expect(item.quantity).toBe(2);
    expect(item.unitPrice).toBe(15000);
    expect(item.lineTotal).toBe(30000);
    // 2 x (0,15 x 18.750 + 500) = 6.625
    expect(item.costTotal).toBe(6625);

    const payment = await prisma.payment.findFirstOrThrow();
    expect(payment.method).toBe("CASH");
    expect(payment.amountReceived).toBe(50000);
    expect(payment.changeAmount).toBe(20000);

    const second = await createSale(
      saleInput([{ productId: ctx.fries.id, quantity: 1 }], { amountReceived: 15000 }),
      sell.cashier.id,
    );
    expect(second.receiptNo).toMatch(/^INV-\d{8}-0002$/);
  });

  it("perubahan harga setelahnya tidak mengubah transaksi lama", async () => {
    await createSale(
      saleInput([{ productId: ctx.fries.id, quantity: 1 }], { amountReceived: 15000 }),
      sell.cashier.id,
    );
    await prisma.product.update({ where: { id: ctx.fries.id }, data: { sellingPrice: 20000 } });

    const item = await prisma.saleItem.findFirstOrThrow();
    expect(item.unitPrice).toBe(15000);
  });

  it("menolak jika bahan tidak cukup dan tidak mengubah apa pun", async () => {
    // 60 porsi butuh 9 Kg, stok hanya 8 Kg
    await expect(
      createSale(
        saleInput([{ productId: ctx.fries.id, quantity: 60 }], { amountReceived: 900000 }),
        sell.cashier.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);

    expect(await prisma.sale.count()).toBe(0);
    expect(await prisma.saleCounter.count()).toBe(0);
    expect(await prisma.stockMovement.count()).toBe(0);
    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("8");
    expect((await balanceOf(sell.kemasan.id, ctx.warehouse.id)).quantity).toBe("100");
  });

  it("menolak uang tunai yang kurang dan tidak mengubah apa pun", async () => {
    await expect(
      createSale(
        saleInput([{ productId: ctx.fries.id, quantity: 2 }], { amountReceived: 20000 }),
        sell.cashier.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);

    expect(await prisma.sale.count()).toBe(0);
    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("8");
  });

  it("QRIS dicatat pas tanpa kembalian", async () => {
    await createSale(
      saleInput([{ productId: ctx.fries.id, quantity: 2 }], { paymentMethod: "QRIS" }),
      sell.cashier.id,
    );

    const payment = await prisma.payment.findFirstOrThrow();
    expect(payment.method).toBe("QRIS");
    expect(payment.amountReceived).toBe(30000);
    expect(payment.changeAmount).toBe(0);
  });

  it("mengirim dua kali dengan kunci yang sama hanya membuat satu transaksi", async () => {
    const input = saleInput([{ productId: ctx.fries.id, quantity: 2 }], { amountReceived: 30000 });

    const first = await createSale(input, sell.cashier.id);
    const second = await createSale(input, sell.cashier.id);

    expect(second.id).toBe(first.id);
    expect(await prisma.sale.count()).toBe(1);
    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("7.7");
  });

  it("dua penjualan bersamaan tidak membuat stok negatif", async () => {
    // Tiap penjualan 30 porsi butuh 4,5 Kg; stok 8 Kg hanya cukup untuk satu.
    const results = await Promise.allSettled([
      createSale(saleInput([{ productId: ctx.fries.id, quantity: 30 }], { amountReceived: 450000 }), sell.cashier.id),
      createSale(saleInput([{ productId: ctx.fries.id, quantity: 30 }], { amountReceived: 450000 }), sell.cashier.id),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(await prisma.sale.count()).toBe(1);
    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("3.5");
    expect((await balanceOf(sell.kemasan.id, ctx.warehouse.id)).quantity).toBe("70");
  });

  it("menolak produk tanpa resep", async () => {
    const noRecipe = await prisma.product.create({
      data: { sku: "PJ-POLOS", name: "Produk Polos", kind: "FINISHED_GOOD", baseUnitId: ctx.porsi.id, sellingPrice: 10000 },
    });

    await expect(
      createSale(saleInput([{ productId: noRecipe.id, quantity: 1 }], { amountReceived: 10000 }), sell.cashier.id),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("menolak produk tanpa harga jual", async () => {
    await prisma.product.update({ where: { id: ctx.fries.id }, data: { sellingPrice: null } });

    await expect(
      createSale(saleInput([{ productId: ctx.fries.id, quantity: 1 }], { amountReceived: 10000 }), sell.cashier.id),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("menggabungkan baris produk yang sama", async () => {
    await createSale(
      saleInput(
        [
          { productId: ctx.fries.id, quantity: 1 },
          { productId: ctx.fries.id, quantity: 2 },
        ],
        { amountReceived: 45000 },
      ),
      sell.cashier.id,
    );

    const items = await prisma.saleItem.findMany();
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(3);
  });
});