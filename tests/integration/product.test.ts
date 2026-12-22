import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import type { ProductInput } from "@/lib/validators/product";
import {
  addConversion,
  createProduct,
  deleteProduct,
  ServiceError,
  setProductActive,
  updateProduct,
} from "@/server/services/product-service";
import { createSale } from "@/server/services/sale-service";
import { type Ctx, newKey, resetDb, seedBasics, seedSelling, setBalance } from "./helpers";

let ctx: Ctx;

const input = (over: Partial<ProductInput> = {}): ProductInput => ({
  name: "Tepung",
  sku: "BB-TEPUNG",
  kind: "RAW_MATERIAL",
  categoryId: null,
  baseUnitId: ctx.kg.id,
  purchasePrice: 12000,
  sellingPrice: undefined,
  minStock: 20,
  ...over,
});

const make = (over: Partial<ProductInput> = {}) => createProduct(input(over), ctx.owner.id);

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("ubah barang", () => {
  it("mengubah nama, harga, dan stok minimum, lalu mencatat audit", async () => {
    const p = await make();

    await updateProduct(p.id, input({ name: "Tepung Terigu", purchasePrice: 13000, minStock: 30 }), ctx.owner.id, true);

    const row = await prisma.product.findUniqueOrThrow({ where: { id: p.id } });
    expect(row.name).toBe("Tepung Terigu");
    expect(row.purchasePrice).toBe(13000);
    expect(row.minStock.toString()).toBe("30");

    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "PRODUCT_UPDATE", entityId: p.id } });
    expect(JSON.stringify(audit.detail)).toContain("purchasePrice");
  });

  it("tanpa perubahan tidak menulis audit", async () => {
    const p = await make();

    await updateProduct(p.id, input(), ctx.owner.id, true);

    expect(await prisma.auditLog.count({ where: { action: "PRODUCT_UPDATE" } })).toBe(0);
  });

  it("barang tanpa riwayat boleh ganti kode, jenis, dan satuan dasar", async () => {
    const p = await make();

    await updateProduct(
      p.id,
      input({ sku: "PD-BARU", kind: "SUPPORTING", baseUnitId: ctx.gram.id }),
      ctx.owner.id,
      true,
    );

    const row = await prisma.product.findUniqueOrThrow({ where: { id: p.id } });
    expect(row.sku).toBe("PD-BARU");
    expect(row.kind).toBe("SUPPORTING");
    expect(row.baseUnitId).toBe(ctx.gram.id);
  });

  it("menolak kode yang sudah dipakai barang lain", async () => {
    await make({ sku: "BB-A", name: "A" });
    const b = await make({ sku: "BB-B", name: "B" });

    await expect(updateProduct(b.id, input({ sku: "BB-A", name: "B" }), ctx.owner.id, true)).rejects.toBeInstanceOf(
      ServiceError,
    );
  });

  it("barang yang sudah punya riwayat mengunci kode, jenis, dan satuan dasar", async () => {
    const p = await make();
    await setBalance(ctx, p.id, 5, 1000);

    await expect(updateProduct(p.id, input({ sku: "BB-LAIN" }), ctx.owner.id, true)).rejects.toBeInstanceOf(ServiceError);
    await expect(updateProduct(p.id, input({ kind: "PACKAGING" }), ctx.owner.id, true)).rejects.toBeInstanceOf(
      ServiceError,
    );
    await expect(
      updateProduct(p.id, input({ baseUnitId: ctx.gram.id }), ctx.owner.id, true),
    ).rejects.toBeInstanceOf(ServiceError);

    // Nama tetap boleh diubah.
    await updateProduct(p.id, input({ name: "Tepung Premium" }), ctx.owner.id, true);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).name).toBe("Tepung Premium");
  });

  it("aturan konversi mengunci satuan dasar walau belum ada riwayat", async () => {
    const p = await make();
    await addConversion(p.id, ctx.dus.id, 20, ctx.owner.id);

    await expect(
      updateProduct(p.id, input({ baseUnitId: ctx.gram.id }), ctx.owner.id, true),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("harga jual hanya berubah jika pengguna boleh mengaturnya", async () => {
    const p = await make({ kind: "FINISHED_GOOD", sellingPrice: 20000 });

    await updateProduct(p.id, input({ kind: "FINISHED_GOOD", sellingPrice: 99999 }), ctx.owner.id, false);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).sellingPrice).toBe(20000);

    await updateProduct(p.id, input({ kind: "FINISHED_GOOD", sellingPrice: 99999 }), ctx.owner.id, true);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).sellingPrice).toBe(99999);
  });
});

describe("nonaktifkan barang", () => {
  it("ditolak selama stok masih ada, diterima setelah kosong", async () => {
    const p = await make();
    await setBalance(ctx, p.id, 5, 1000);

    await expect(setProductActive(p.id, false, ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).isActive).toBe(true);

    await setBalance(ctx, p.id, 0, 0);
    await setProductActive(p.id, false, ctx.owner.id);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).isActive).toBe(false);
  });

  it("ditolak selama dipakai di resep produk aktif", async () => {
    const raw = await make();
    await prisma.recipe.create({
      data: {
        productId: ctx.fries.id,
        updatedById: ctx.owner.id,
        items: {
          create: [{ ingredientId: raw.id, unitId: ctx.kg.id, position: 1, quantity: 0.1, baseQuantity: 0.1 }],
        },
      },
    });

    await expect(setProductActive(raw.id, false, ctx.owner.id)).rejects.toThrow(/Kentang Goreng/);

    // Setelah produk jadi itu nonaktif, bahan boleh dinonaktifkan.
    await setProductActive(ctx.fries.id, false, ctx.owner.id);
    await setProductActive(raw.id, false, ctx.owner.id);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: raw.id } })).isActive).toBe(false);
  });

  it("bisa diaktifkan kembali dan keduanya tercatat di audit", async () => {
    const p = await make();

    await setProductActive(p.id, false, ctx.owner.id);
    await setProductActive(p.id, true, ctx.owner.id);

    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).isActive).toBe(true);
    const actions = (await prisma.auditLog.findMany({ where: { entityId: p.id } })).map((a) => a.action);
    expect(actions).toContain("PRODUCT_DEACTIVATE");
    expect(actions).toContain("PRODUCT_ACTIVATE");
  });

  it("produk jadi yang dinonaktifkan tidak bisa dijual", async () => {
    const sell = await seedSelling(ctx);
    await setProductActive(ctx.fries.id, false, ctx.owner.id);

    await expect(
      createSale(
        {
          idempotencyKey: newKey(),
          items: [{ productId: ctx.fries.id, quantity: 1 }],
          paymentMethod: "CASH",
          amountReceived: 50000,
          paymentNote: undefined,
        },
        sell.cashier.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);
    expect(await prisma.sale.count()).toBe(0);
  });
});

describe("hapus barang", () => {
  it("menghapus barang tanpa riwayat beserta konversinya dan mencatat audit", async () => {
    const p = await make();
    await addConversion(p.id, ctx.dus.id, 20, ctx.owner.id);

    await deleteProduct(p.id, ctx.owner.id);

    expect(await prisma.product.findUnique({ where: { id: p.id } })).toBeNull();
    expect(await prisma.unitConversion.count({ where: { productId: p.id } })).toBe(0);
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "PRODUCT_DELETE", entityId: p.id } });
    expect(JSON.stringify(audit.detail)).toContain("BB-TEPUNG");
  });

  it("kode barang yang dihapus bisa dipakai lagi", async () => {
    const p = await make();
    await deleteProduct(p.id, ctx.owner.id);

    const again = await make();
    expect(again.sku).toBe("BB-TEPUNG");
  });

  it("menolak menghapus barang yang sudah punya stok atau saldo", async () => {
    const p = await make();
    await setBalance(ctx, p.id, 5, 1000);

    await expect(deleteProduct(p.id, ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
    expect(await prisma.product.findUnique({ where: { id: p.id } })).not.toBeNull();
  });

  it("menolak menghapus bahan yang dipakai di resep", async () => {
    const raw = await make();
    await prisma.recipe.create({
      data: {
        productId: ctx.fries.id,
        updatedById: ctx.owner.id,
        items: {
          create: [{ ingredientId: raw.id, unitId: ctx.kg.id, position: 1, quantity: 0.1, baseQuantity: 0.1 }],
        },
      },
    });

    await expect(deleteProduct(raw.id, ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
    // Produk jadi yang punya resep juga dilindungi.
    await expect(deleteProduct(ctx.fries.id, ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
  });

  it("barang yang tidak ada ditolak dengan pesan jelas", async () => {
    await expect(deleteProduct("tidak-ada", ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
  });
});