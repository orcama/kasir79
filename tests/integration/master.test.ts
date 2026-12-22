import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  deleteCategory,
  deleteSupplier,
  deleteUnit,
  resolveSupplier,
  saveCategory,
  saveSupplier,
  saveUnit,
} from "@/server/services/master-service";
import { ServiceError } from "@/server/services/product-service";
import { newKey, type Ctx, resetDb, seedBasics } from "./helpers";

let ctx: Ctx;

const supplier = (over: Partial<Parameters<typeof saveSupplier>[0]> = {}) =>
  saveSupplier({ name: "Toko Maju", phone: null, isActive: true, ...over }, ctx.owner.id);

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("pemasok", () => {
  it("menolak nama ganda tanpa membedakan huruf besar kecil", async () => {
    await supplier();

    await expect(supplier({ name: "toko maju" })).rejects.toBeInstanceOf(ServiceError);
    expect(await prisma.supplier.count()).toBe(1);
  });

  it("mengubah pemasok dan mencatat perubahan di audit", async () => {
    const s = await supplier();

    await supplier({ id: s.id, name: "Toko Maju Jaya", phone: "0812" });

    const row = await prisma.supplier.findUniqueOrThrow({ where: { id: s.id } });
    expect(row.name).toBe("Toko Maju Jaya");
    expect(row.phone).toBe("0812");
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "SUPPLIER_UPDATE", entityId: s.id } });
    expect(JSON.stringify(audit.detail)).toContain("phone");
  });

  it("pembelian memakai pemasok yang sudah ada walau huruf berbeda", async () => {
    const s = await supplier();

    const found = await prisma.$transaction((tx) => resolveSupplier(tx, "  TOKO MAJU "));

    expect(found.id).toBe(s.id);
    expect(await prisma.supplier.count()).toBe(1);
  });

  it("nama pemasok yang belum ada otomatis dibuat", async () => {
    const created = await prisma.$transaction((tx) => resolveSupplier(tx, "Pasar Baru"));

    expect(created.name).toBe("Pasar Baru");
    expect(await prisma.supplier.count()).toBe(1);
  });

  it("menolak pemasok yang dinonaktifkan", async () => {
    await supplier({ isActive: false });

    await expect(prisma.$transaction((tx) => resolveSupplier(tx, "Toko Maju"))).rejects.toBeInstanceOf(ServiceError);
  });

  it("hapus: ditolak jika sudah dipakai pembelian, diizinkan jika belum", async () => {
    const used = await supplier();
    const free = await supplier({ name: "Pasar Lama" });
    await prisma.purchase.create({
      data: {
        supplierId: used.id,
        date: new Date(),
        totalCost: 1000,
        idempotencyKey: newKey(),
        createdById: ctx.user.id,
      },
    });

    await expect(deleteSupplier(used.id, ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
    await deleteSupplier(free.id, ctx.owner.id);

    expect(await prisma.supplier.findUnique({ where: { id: used.id } })).not.toBeNull();
    expect(await prisma.supplier.findUnique({ where: { id: free.id } })).toBeNull();
  });
});

describe("satuan", () => {
  it("menolak nama ganda tanpa membedakan huruf, tapi boleh ganti nama", async () => {
    await expect(
      saveUnit({ name: ctx.kg.name.toLowerCase(), symbol: "x" }, ctx.owner.id),
    ).rejects.toBeInstanceOf(ServiceError);

    const ikat = await saveUnit({ name: "Ikat", symbol: "ikt" }, ctx.owner.id);
    await saveUnit({ id: ikat.id, name: "Ikatan", symbol: "ikt" }, ctx.owner.id);

    expect((await prisma.unit.findUniqueOrThrow({ where: { id: ikat.id } })).name).toBe("Ikatan");
  });

  it("hapus: ditolak jika dipakai, diizinkan jika bebas", async () => {
    const free = await saveUnit({ name: "Ikat", symbol: "ikt" }, ctx.owner.id);

    await expect(deleteUnit(ctx.kg.id, ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
    await deleteUnit(free.id, ctx.owner.id);

    expect(await prisma.unit.findUnique({ where: { id: free.id } })).toBeNull();
    expect(await prisma.auditLog.count({ where: { action: "UNIT_DELETE", entityId: free.id } })).toBe(1);
  });
});

describe("kategori", () => {
  it("menolak nama ganda tanpa membedakan huruf", async () => {
    await saveCategory({ name: "Bumbu" }, ctx.owner.id);

    await expect(saveCategory({ name: "BUMBU" }, ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
    expect(await prisma.category.count()).toBe(1);
  });

  it("hapus: ditolak selama ada barang di dalamnya, diizinkan setelah dipindah", async () => {
    const category = await saveCategory({ name: "Bumbu" }, ctx.owner.id);
    const product = await prisma.product.create({
      data: {
        name: "Garam",
        sku: "BB-GARAM",
        kind: "RAW_MATERIAL",
        baseUnitId: ctx.kg.id,
        categoryId: category.id,
      },
    });

    await expect(deleteCategory(category.id, ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);

    await prisma.product.update({ where: { id: product.id }, data: { categoryId: null } });
    await deleteCategory(category.id, ctx.owner.id);

    expect(await prisma.category.findUnique({ where: { id: category.id } })).toBeNull();
  });
});