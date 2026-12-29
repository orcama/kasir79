import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createProduct } from "@/server/services/product-service";
import { createSale, voidSale } from "@/server/services/sale-service";
import { balanceOf, newKey, resetDb, seedBasics, seedSelling, setBalance, type Ctx } from "./helpers";

let ctx: Ctx;
let teh: { id: string };
let air: { id: string };

async function makeDirectProduct(sku: string, name: string, offersTemperature: boolean) {
  return prisma.product.create({
    data: {
      sku,
      name,
      kind: "FINISHED_GOOD",
      baseUnitId: ctx.fries.baseUnitId,
      sellingPrice: 5000,
      offersTemperature,
    },
  });
}

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  await seedSelling(ctx);
  teh = await makeDirectProduct("PJ-TEH-TES", "Teh Manis", true);
  air = await makeDirectProduct("PJ-AIR-TES", "Air Putih", false);
  await setBalance(ctx, teh.id, 10, 1000);
  await setBalance(ctx, air.id, 10, 1000);
});

describe("pilihan Hangat atau Dingin", () => {
  it("menyimpan dua baris untuk produk yang sama dan menjumlahkan stoknya", async () => {
    const sale = await createSale(
      {
        idempotencyKey: newKey(),
        items: [
          { productId: teh.id, quantity: 1, temperature: "HOT" },
          { productId: teh.id, quantity: 2, temperature: "COLD" },
        ],
        paymentMethod: "QRIS",
      },
      ctx.owner.id,
    );

    expect(sale.totalAmount).toBe(15000);
    const items = await prisma.saleItem.findMany({ where: { saleId: sale.id } });
    expect(items).toHaveLength(2);
    expect(items.find((i) => i.temperature === "HOT")?.quantity).toBe(1);
    expect(items.find((i) => i.temperature === "COLD")?.quantity).toBe(2);

    // Stok dipakai bersama: 10 - 3 = 7.
    expect((await balanceOf(teh.id, ctx.warehouse.id)).quantity).toBe("7");
  });

  it("menggabungkan baris dengan produk dan pilihan yang sama", async () => {
    const sale = await createSale(
      {
        idempotencyKey: newKey(),
        items: [
          { productId: teh.id, quantity: 1, temperature: "HOT" },
          { productId: teh.id, quantity: 2, temperature: "HOT" },
        ],
        paymentMethod: "QRIS",
      },
      ctx.owner.id,
    );

    const items = await prisma.saleItem.findMany({ where: { saleId: sale.id } });
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(3);
    expect(items[0].temperature).toBe("HOT");
  });

  it("menolak produk yang punya pilihan jika pilihannya kosong", async () => {
    await expect(
      createSale(
        {
          idempotencyKey: newKey(),
          items: [{ productId: teh.id, quantity: 1 }],
          paymentMethod: "QRIS",
        },
        ctx.owner.id,
      ),
    ).rejects.toThrow(/Hangat atau Dingin/);

    expect(await prisma.sale.count()).toBe(0);
    expect((await balanceOf(teh.id, ctx.warehouse.id)).quantity).toBe("10");
  });

  it("menolak pilihan untuk produk yang tidak menawarkannya", async () => {
    await expect(
      createSale(
        {
          idempotencyKey: newKey(),
          items: [{ productId: air.id, quantity: 1, temperature: "HOT" }],
          paymentMethod: "QRIS",
        },
        ctx.owner.id,
      ),
    ).rejects.toThrow(/tidak punya pilihan/);

    expect(await prisma.sale.count()).toBe(0);
  });

  it("menolak jika jumlah Hangat dan Dingin bersama melebihi stok", async () => {
    await setBalance(ctx, teh.id, 2, 1000);

    await expect(
      createSale(
        {
          idempotencyKey: newKey(),
          items: [
            { productId: teh.id, quantity: 1, temperature: "HOT" },
            { productId: teh.id, quantity: 2, temperature: "COLD" },
          ],
          paymentMethod: "QRIS",
        },
        ctx.owner.id,
      ),
    ).rejects.toThrow(/tidak cukup/);

    expect(await prisma.sale.count()).toBe(0);
    expect((await balanceOf(teh.id, ctx.warehouse.id)).quantity).toBe("2");
  });

  it("pembatalan mengembalikan seluruh stok dan pilihan tetap tercatat", async () => {
    const sale = await createSale(
      {
        idempotencyKey: newKey(),
        items: [
          { productId: teh.id, quantity: 1, temperature: "HOT" },
          { productId: teh.id, quantity: 2, temperature: "COLD" },
        ],
        paymentMethod: "QRIS",
      },
      ctx.owner.id,
    );
    await voidSale(sale.id, "salah pesan", ctx.owner.id);

    expect((await balanceOf(teh.id, ctx.warehouse.id)).quantity).toBe("10");
    const items = await prisma.saleItem.findMany({ where: { saleId: sale.id } });
    expect(items.map((i) => i.temperature).sort()).toEqual(["COLD", "HOT"]);
  });
});

describe("pilihan Hangat atau Dingin di data barang", () => {
  it("menolak pilihan untuk barang yang bukan produk jadi", async () => {
    await expect(
      createProduct(
        {
          name: "Gula",
          sku: "BB-GULA-TES",
          kind: "RAW_MATERIAL",
          categoryId: null,
          baseUnitId: ctx.fries.baseUnitId,
          purchasePrice: 0,
          sellingPrice: undefined,
          minStock: 0,
          offersTemperature: true,
        },
        ctx.owner.id,
      ),
    ).rejects.toThrow(/hanya untuk produk jadi/);

    expect(await prisma.product.count({ where: { sku: "BB-GULA-TES" } })).toBe(0);
  });
});