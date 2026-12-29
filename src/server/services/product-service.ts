import { prisma } from "@/lib/prisma";
import type { ProductInput, ProductKindName } from "@/lib/validators/product";

// Cukup tabel-tabel yang diperiksa; berlaku untuk prisma biasa maupun klien transaksi.
type UsageDb = Pick<
  typeof prisma,
  | "stockMovement"
  | "stockBalance"
  | "purchaseItem"
  | "saleItem"
  | "stockOpnameItem"
  | "productionBatch"
  | "recipeItem"
  | "recipe"
  | "unitConversion"
>;

export class ServiceError extends Error {}

export async function listProducts(opts: { search?: string; kind?: ProductKindName }) {
  return prisma.product.findMany({
    where: {
      ...(opts.kind ? { kind: opts.kind } : {}),
      ...(opts.search
        ? {
            OR: [
              { name: { contains: opts.search, mode: "insensitive" as const } },
              { sku: { contains: opts.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    include: { baseUnit: true, category: true },
    orderBy: { name: "asc" },
  });
}

export async function listFormOptions() {
  const [categories, units] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.unit.findMany({ orderBy: { name: "asc" } }),
  ]);
  return { categories, units };
}

export async function createProduct(input: ProductInput, userId: string) {
  const existing = await prisma.product.findUnique({ where: { sku: input.sku } });
  if (existing) throw new ServiceError("Kode barang sudah dipakai. Gunakan kode lain.");
  if (input.offersTemperature && input.kind !== "FINISHED_GOOD") {
    throw new ServiceError("Pilihan Hangat atau Dingin hanya untuk produk jadi.");
  }

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: input.name,
        sku: input.sku,
        kind: input.kind,
        categoryId: input.categoryId,
        baseUnitId: input.baseUnitId,
        purchasePrice: input.purchasePrice,
        sellingPrice: input.sellingPrice ?? null,
        minStock: input.minStock,
        offersTemperature: input.offersTemperature ?? false,
      },
    });
    await tx.auditLog.create({
      data: {
        userId,
        action: "PRODUCT_CREATE",
        entity: "Product",
        entityId: product.id,
        detail: { sku: product.sku, name: product.name },
      },
    });
    return product;
  });
}

export async function getProductWithConversions(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: {
      baseUnit: true,
      conversions: { include: { unit: true }, orderBy: { unit: { name: "asc" } } },
    },
  });
}

export async function addConversion(
  productId: string,
  unitId: string,
  factor: number,
  userId: string,
) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new ServiceError("Barang tidak ditemukan.");
  if (product.baseUnitId === unitId) {
    throw new ServiceError("Satuan ini sudah menjadi satuan dasar. Pilih satuan beli yang lain.");
  }
  const existing = await prisma.unitConversion.findUnique({
    where: { productId_unitId: { productId, unitId } },
  });
  if (existing) throw new ServiceError("Satuan ini sudah punya aturan konversi. Hapus dulu untuk mengubahnya.");

  return prisma.$transaction(async (tx) => {
    const conversion = await tx.unitConversion.create({ data: { productId, unitId, factor } });
    await tx.auditLog.create({
      data: {
        userId,
        action: "CONVERSION_CREATE",
        entity: "Product",
        entityId: productId,
        detail: { unitId, factor },
      },
    });
    return conversion;
  });
}

export async function removeConversion(conversionId: string, userId: string) {
  const conversion = await prisma.unitConversion.findUnique({ where: { id: conversionId } });
  if (!conversion) throw new ServiceError("Aturan konversi tidak ditemukan.");

  await prisma.$transaction(async (tx) => {
    await tx.unitConversion.delete({ where: { id: conversionId } });
    await tx.auditLog.create({
      data: {
        userId,
        action: "CONVERSION_DELETE",
        entity: "Product",
        entityId: conversion.productId,
        detail: { unitId: conversion.unitId, factor: conversion.factor.toString() },
      },
    });
  });
}


/** Apakah barang sudah dipakai di transaksi, dan apakah punya aturan konversi. */
async function productUsage(db: UsageDb, id: string) {
  const [movements, balances, purchases, sales, opnames, batches, usedInRecipes, ownRecipe, conversions] =
    await Promise.all([
      db.stockMovement.count({ where: { productId: id } }),
      db.stockBalance.count({ where: { productId: id } }),
      db.purchaseItem.count({ where: { productId: id } }),
      db.saleItem.count({ where: { productId: id } }),
      db.stockOpnameItem.count({ where: { productId: id } }),
      db.productionBatch.count({ where: { OR: [{ inputProductId: id }, { outputProductId: id }] } }),
      db.recipeItem.count({ where: { ingredientId: id } }),
      db.recipe.count({ where: { productId: id } }),
      db.unitConversion.count({ where: { productId: id } }),
    ]);

  return {
    hasHistory:
      movements + balances + purchases + sales + opnames + batches + usedInRecipes + ownRecipe > 0,
    hasConversions: conversions > 0,
  };
}

export async function getProductForEdit(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, include: { baseUnit: true } });
  if (!product) return null;
  return { product, usage: await productUsage(prisma, id) };
}

export async function updateProduct(
  id: string,
  input: ProductInput,
  userId: string,
  canSetSellingPrice: boolean,
) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id } });
    if (!product) throw new ServiceError("Barang tidak ditemukan.");

    const { hasHistory, hasConversions } = await productUsage(tx, id);

    if (input.sku !== product.sku) {
      if (hasHistory) {
        throw new ServiceError("Kode barang tidak bisa diubah karena barang ini sudah punya riwayat.");
      }
      const clash = await tx.product.findUnique({ where: { sku: input.sku } });
      if (clash) throw new ServiceError("Kode barang sudah dipakai. Gunakan kode lain.");
    }
    if (input.kind !== product.kind && hasHistory) {
      throw new ServiceError("Jenis barang tidak bisa diubah karena barang ini sudah punya riwayat.");
    }
    if (input.baseUnitId !== product.baseUnitId) {
      if (hasHistory) {
        throw new ServiceError("Satuan dasar tidak bisa diubah karena barang ini sudah punya riwayat.");
      }
      if (hasConversions) {
        throw new ServiceError("Hapus dulu aturan konversi barang ini sebelum mengganti satuan dasar.");
      }
    }

    if (input.offersTemperature && input.kind !== "FINISHED_GOOD") {
      throw new ServiceError("Pilihan Hangat atau Dingin hanya untuk produk jadi.");
    }

    const before = {
      name: product.name,
      sku: product.sku,
      kind: product.kind as string,
      categoryId: product.categoryId,
      baseUnitId: product.baseUnitId,
      purchasePrice: product.purchasePrice,
      sellingPrice: product.sellingPrice,
      minStock: Number(product.minStock.toString()),
      offersTemperature: product.offersTemperature,
    };
    const next = {
      name: input.name,
      sku: input.sku,
      kind: input.kind as string,
      categoryId: input.categoryId,
      baseUnitId: input.baseUnitId,
      purchasePrice: input.purchasePrice,
      // Harga jual hanya boleh diubah Pemilik; selain itu nilai lama dipertahankan.
      sellingPrice: canSetSellingPrice ? (input.sellingPrice ?? null) : product.sellingPrice,
      minStock: input.minStock,
      offersTemperature: input.offersTemperature ?? false,
    };

    const keys = Object.keys(next) as Array<keyof typeof next>;
    const changes = Object.fromEntries(
      keys.filter((k) => before[k] !== next[k]).map((k) => [k, { from: before[k], to: next[k] }]),
    );
    if (Object.keys(changes).length === 0) return product;

    const updated = await tx.product.update({
      where: { id },
      data: { ...next, kind: input.kind },
    });
    await tx.auditLog.create({
      data: {
        userId,
        action: "PRODUCT_UPDATE",
        entity: "Product",
        entityId: id,
        detail: { sku: product.sku, changes },
      },
    });
    return updated;
  });
}

export async function setProductActive(id: string, active: boolean, userId: string) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id }, include: { baseUnit: true } });
    if (!product) throw new ServiceError("Barang tidak ditemukan.");
    if (product.isActive === active) return product;

    if (!active) {
      const balances = await tx.stockBalance.findMany({ where: { productId: id } });
      const withStock = balances.find((b) => b.quantity.gt(0));
      if (withStock) {
        throw new ServiceError(
          `Stok ${product.name} masih ${withStock.quantity.toString()} ${product.baseUnit.name}. ` +
            "Kosongkan dulu lewat Cek Stok atau Bahan Terbuang.",
        );
      }

      const usages = await tx.recipeItem.findMany({
        where: { ingredientId: id, recipe: { product: { isActive: true } } },
        include: { recipe: { include: { product: true } } },
      });
      if (usages.length > 0) {
        const names = [...new Set(usages.map((u) => u.recipe.product.name))].slice(0, 5).join(", ");
        throw new ServiceError(`${product.name} masih dipakai di resep: ${names}. Ubah resepnya dulu.`);
      }
    }

    const updated = await tx.product.update({ where: { id }, data: { isActive: active } });
    await tx.auditLog.create({
      data: {
        userId,
        action: active ? "PRODUCT_ACTIVATE" : "PRODUCT_DEACTIVATE",
        entity: "Product",
        entityId: id,
        detail: { sku: product.sku, name: product.name },
      },
    });
    return updated;
  });
}

export async function deleteProduct(id: string, userId: string) {
  try {
    await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product) throw new ServiceError("Barang tidak ditemukan.");

      const { hasHistory } = await productUsage(tx, id);
      if (hasHistory) {
        throw new ServiceError(
          "Barang ini sudah punya riwayat (stok, pembelian, penjualan, atau resep), jadi tidak bisa dihapus. " +
            "Nonaktifkan saja agar riwayatnya tetap utuh.",
        );
      }

      // Aturan konversi hanya pengaturan, jadi ikut dihapus.
      await tx.unitConversion.deleteMany({ where: { productId: id } });
      await tx.product.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          userId,
          action: "PRODUCT_DELETE",
          entity: "Product",
          entityId: id,
          detail: { sku: product.sku, name: product.name },
        },
      });
    });
  } catch (error) {
    // Ada catatan yang muncul bersamaan setelah pemeriksaan: database menolak penghapusan.
    if (typeof error === "object" && error && "code" in error && error.code === "P2003") {
      throw new ServiceError("Barang ini baru saja dipakai di catatan lain, jadi tidak bisa dihapus. Nonaktifkan saja.");
    }
    throw error;
  }
}