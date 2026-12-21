import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createSale, voidSale } from "@/server/services/sale-service";
import { listMenu } from "@/server/services/sale-queries";
import { listStock } from "@/server/services/stock-service";
import { ServiceError } from "@/server/services/product-service";
import { type Ctx, balanceOf, newKey, resetDb, seedBasics, seedSelling, setBalance } from "./helpers";

let ctx: Ctx;
let sell: Awaited<ReturnType<typeof seedSelling>>;

async function makeWater() {
  return prisma.product.create({
    data: {
      name: "Air Mineral",
      sku: "FG-AIR",
      kind: "FINISHED_GOOD",
      baseUnitId: ctx.porsi.id,
      purchasePrice: 3000,
      sellingPrice: 5000,
      minStock: 0,
    },
  });
}

function sale(items: Array<{ productId: string; quantity: number }>, key = newKey(), received = 50000) {
  return createSale(
    { idempotencyKey: key, items, paymentMethod: "CASH", amountReceived: received, paymentNote: undefined },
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

describe("penjualan langsung dari stok", () => {
  it("mengurangi stok barang itu sendiri dan mencatat HPP", async () => {
    const water = await makeWater();
    await setBalance(ctx, water.id, 10, 3000);

    const result = await sale([{ productId: water.id, quantity: 3 }]);

    expect(result.totalAmount).toBe(15000);
    expect((await balanceOf(water.id, ctx.warehouse.id)).quantity).toBe("7");

    const item = await prisma.saleItem.findFirstOrThrow({ where: { saleId: result.id } });
    expect(item.costTotal).toBe(9000);

    const movements = await prisma.stockMovement.findMany({ where: { productId: water.id, type: "SALE_OUT" } });
    expect(movements).toHaveLength(1);
    expect(movements[0].quantity.toString()).toBe("-3");
  });

  it("menolak jika stok tidak cukup dan tidak mengubah apa pun", async () => {
    const water = await makeWater();
    await setBalance(ctx, water.id, 2, 3000);

    await expect(sale([{ productId: water.id, quantity: 3 }])).rejects.toBeInstanceOf(ServiceError);

    expect((await balanceOf(water.id, ctx.warehouse.id)).quantity).toBe("2");
    expect(await prisma.sale.count()).toBe(0);
  });

  it("pembatalan mengembalikan stok barang itu", async () => {
    const water = await makeWater();
    await setBalance(ctx, water.id, 10, 3000);
    const made = await sale([{ productId: water.id, quantity: 4 }]);

    await voidSale(made.id, "Salah pesan", ctx.owner.id);

    expect((await balanceOf(water.id, ctx.warehouse.id)).quantity).toBe("10");
  });

  it("satu keranjang boleh memuat produk beresep dan produk langsung", async () => {
    const water = await makeWater();
    await setBalance(ctx, water.id, 5, 3000);

    const made = await sale([
      { productId: ctx.fries.id, quantity: 2 },
      { productId: water.id, quantity: 1 },
    ]);

    expect(made.totalAmount).toBe(35000);
    expect((await balanceOf(water.id, ctx.warehouse.id)).quantity).toBe("4");
    const items = await prisma.saleItem.findMany({ where: { saleId: made.id } });
    expect(items.reduce((sum, i) => sum + i.costTotal, 0)).toBe(6625 + 3000);
  });

  it("klik ganda dengan kunci yang sama hanya menjual sekali", async () => {
    const water = await makeWater();
    await setBalance(ctx, water.id, 10, 3000);
    const key = newKey();

    const first = await sale([{ productId: water.id, quantity: 2 }], key);
    const second = await sale([{ productId: water.id, quantity: 2 }], key);

    expect(second.id).toBe(first.id);
    expect(await prisma.sale.count()).toBe(1);
    expect((await balanceOf(water.id, ctx.warehouse.id)).quantity).toBe("8");
  });
});

describe("menu dan persediaan", () => {
  it("menu Kasir memuat produk langsung dengan sisa stok dibulatkan ke bawah", async () => {
    const water = await makeWater();
    await setBalance(ctx, water.id, 7.5, 3000);

    const menu = await listMenu();
    expect(menu.find((m) => m.id === water.id)?.maxServings).toBe(7);
    expect(menu.some((m) => m.id === ctx.fries.id)).toBe(true);
  });

  it("persediaan memuat produk langsung, tetapi tidak produk beresep", async () => {
    const water = await makeWater();
    await setBalance(ctx, water.id, 7, 3000);

    const names = (await listStock()).map((s) => s.name);
    expect(names).toContain("Air Mineral");
    expect(names).not.toContain("Kentang Goreng");
  });
});