import { prisma } from "@/lib/prisma";
import type { ProductInput, ProductKindName } from "@/lib/validators/product";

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