import { prisma } from "@/lib/prisma";
import { ServiceError } from "./product-service";

type Scalar = string | number | boolean | null;
type SupplierDb = Pick<typeof prisma, "supplier">;

const hasCode = (e: unknown, code: string) =>
  typeof e === "object" && e !== null && "code" in e && e.code === code;

/** Daftar kolom yang berubah, untuk log audit. */
function diff<T extends Record<string, Scalar>>(before: T, next: T) {
  return Object.fromEntries(
    Object.keys(next)
      .filter((k) => before[k] !== next[k])
      .map((k) => [k, { from: before[k], to: next[k] }]),
  );
}

const STILL_USED = "Barang ini baru saja dipakai di catatan lain, jadi tidak bisa dihapus.";

// ---------- Pemasok ----------

export async function listSuppliers() {
  return prisma.supplier.findMany({
    include: { _count: { select: { purchases: true } } },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
}

/**
 * Dipakai formulir Pembelian: nama diketik bebas. Nama dicocokkan tanpa membedakan huruf besar
 * kecil, pemasok nonaktif ditolak, dan nama baru otomatis menjadi pemasok baru.
 */
export async function resolveSupplier(db: SupplierDb, rawName: string) {
  const name = rawName.trim();
  const found = await db.supplier.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    orderBy: { createdAt: "asc" },
  });
  if (found) {
    if (!found.isActive) {
      throw new ServiceError(`Pemasok ${found.name} sedang dinonaktifkan. Aktifkan dulu di menu Data Master.`);
    }
    return found;
  }
  return db.supplier.upsert({ where: { name }, update: {}, create: { name } });
}

export type SupplierInput = { id?: string; name: string; phone: string | null; isActive: boolean };

export async function saveSupplier(input: SupplierInput, actorId: string) {
  const clash = await prisma.supplier.findFirst({
    where: {
      name: { equals: input.name, mode: "insensitive" },
      ...(input.id ? { id: { not: input.id } } : {}),
    },
    select: { name: true },
  });
  if (clash) throw new ServiceError(`Pemasok ${clash.name} sudah ada.`);

  try {
    return await prisma.$transaction(async (tx) => {
      if (!input.id) {
        const created = await tx.supplier.create({
          data: { name: input.name, phone: input.phone, isActive: input.isActive },
        });
        await tx.auditLog.create({
          data: {
            userId: actorId,
            action: "SUPPLIER_CREATE",
            entity: "Supplier",
            entityId: created.id,
            detail: { name: created.name },
          },
        });
        return created;
      }

      const before = await tx.supplier.findUnique({ where: { id: input.id } });
      if (!before) throw new ServiceError("Pemasok tidak ditemukan.");

      const changes = diff(
        { name: before.name, phone: before.phone, isActive: before.isActive },
        { name: input.name, phone: input.phone, isActive: input.isActive },
      );
      if (Object.keys(changes).length === 0) return before;

      const updated = await tx.supplier.update({
        where: { id: input.id },
        data: { name: input.name, phone: input.phone, isActive: input.isActive },
      });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          action: "SUPPLIER_UPDATE",
          entity: "Supplier",
          entityId: input.id,
          detail: { name: before.name, changes },
        },
      });
      return updated;
    });
  } catch (error) {
    if (hasCode(error, "P2002")) throw new ServiceError("Nama pemasok sudah dipakai.");
    throw error;
  }
}

export async function deleteSupplier(id: string, actorId: string) {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: { _count: { select: { purchases: true } } },
  });
  if (!supplier) throw new ServiceError("Pemasok tidak ditemukan.");
  if (supplier._count.purchases > 0) {
    throw new ServiceError(
      `${supplier.name} sudah dipakai di ${supplier._count.purchases} pembelian, jadi tidak bisa dihapus. Nonaktifkan saja.`,
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.supplier.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          action: "SUPPLIER_DELETE",
          entity: "Supplier",
          entityId: id,
          detail: { name: supplier.name },
        },
      });
    });
  } catch (error) {
    if (hasCode(error, "P2003")) throw new ServiceError(`${supplier.name}: ${STILL_USED}`);
    throw error;
  }
}

// ---------- Satuan ----------

const UNIT_USAGE = { baseProducts: true, fromConversion: true, purchaseItems: true, recipeItems: true } as const;

export async function listUnits() {
  const units = await prisma.unit.findMany({
    include: { _count: { select: UNIT_USAGE } },
    orderBy: { name: "asc" },
  });
  return units.map((u) => ({
    id: u.id,
    name: u.name,
    symbol: u.symbol,
    usedCount:
      u._count.baseProducts + u._count.fromConversion + u._count.purchaseItems + u._count.recipeItems,
  }));
}

export type UnitInput = { id?: string; name: string; symbol: string };

export async function saveUnit(input: UnitInput, actorId: string) {
  const clash = await prisma.unit.findFirst({
    where: {
      name: { equals: input.name, mode: "insensitive" },
      ...(input.id ? { id: { not: input.id } } : {}),
    },
    select: { name: true },
  });
  if (clash) throw new ServiceError(`Satuan ${clash.name} sudah ada.`);

  try {
    return await prisma.$transaction(async (tx) => {
      if (!input.id) {
        const created = await tx.unit.create({ data: { name: input.name, symbol: input.symbol } });
        await tx.auditLog.create({
          data: {
            userId: actorId,
            action: "UNIT_CREATE",
            entity: "Unit",
            entityId: created.id,
            detail: { name: created.name, symbol: created.symbol },
          },
        });
        return created;
      }

      const before = await tx.unit.findUnique({ where: { id: input.id } });
      if (!before) throw new ServiceError("Satuan tidak ditemukan.");

      const changes = diff(
        { name: before.name, symbol: before.symbol },
        { name: input.name, symbol: input.symbol },
      );
      if (Object.keys(changes).length === 0) return before;

      const updated = await tx.unit.update({
        where: { id: input.id },
        data: { name: input.name, symbol: input.symbol },
      });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          action: "UNIT_UPDATE",
          entity: "Unit",
          entityId: input.id,
          detail: { name: before.name, changes },
        },
      });
      return updated;
    });
  } catch (error) {
    if (hasCode(error, "P2002")) throw new ServiceError("Nama satuan sudah dipakai.");
    throw error;
  }
}

export async function deleteUnit(id: string, actorId: string) {
  const unit = await prisma.unit.findUnique({ where: { id }, include: { _count: { select: UNIT_USAGE } } });
  if (!unit) throw new ServiceError("Satuan tidak ditemukan.");

  const c = unit._count;
  const parts = [
    c.baseProducts > 0 && `satuan dasar ${c.baseProducts} barang`,
    c.fromConversion > 0 && `${c.fromConversion} aturan konversi`,
    c.purchaseItems > 0 && `${c.purchaseItems} item pembelian`,
    c.recipeItems > 0 && `${c.recipeItems} bahan resep`,
  ].filter((p): p is string => Boolean(p));
  if (parts.length > 0) {
    throw new ServiceError(`Satuan ${unit.name} masih dipakai: ${parts.join(", ")}. Satuan yang sudah dipakai tidak bisa dihapus.`);
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.unit.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          action: "UNIT_DELETE",
          entity: "Unit",
          entityId: id,
          detail: { name: unit.name, symbol: unit.symbol },
        },
      });
    });
  } catch (error) {
    if (hasCode(error, "P2003")) throw new ServiceError(`Satuan ${unit.name}: ${STILL_USED}`);
    throw error;
  }
}

// ---------- Kategori ----------

export async function listCategories() {
  const categories = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: { name: "asc" },
  });
  return categories.map((c) => ({ id: c.id, name: c.name, productCount: c._count.products }));
}

export type CategoryInput = { id?: string; name: string };

export async function saveCategory(input: CategoryInput, actorId: string) {
  const clash = await prisma.category.findFirst({
    where: {
      name: { equals: input.name, mode: "insensitive" },
      ...(input.id ? { id: { not: input.id } } : {}),
    },
    select: { name: true },
  });
  if (clash) throw new ServiceError(`Kategori ${clash.name} sudah ada.`);

  try {
    return await prisma.$transaction(async (tx) => {
      if (!input.id) {
        const created = await tx.category.create({ data: { name: input.name } });
        await tx.auditLog.create({
          data: {
            userId: actorId,
            action: "CATEGORY_CREATE",
            entity: "Category",
            entityId: created.id,
            detail: { name: created.name },
          },
        });
        return created;
      }

      const before = await tx.category.findUnique({ where: { id: input.id } });
      if (!before) throw new ServiceError("Kategori tidak ditemukan.");
      if (before.name === input.name) return before;

      const updated = await tx.category.update({ where: { id: input.id }, data: { name: input.name } });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          action: "CATEGORY_UPDATE",
          entity: "Category",
          entityId: input.id,
          detail: { changes: { name: { from: before.name, to: input.name } } },
        },
      });
      return updated;
    });
  } catch (error) {
    if (hasCode(error, "P2002")) throw new ServiceError("Nama kategori sudah dipakai.");
    throw error;
  }
}

export async function deleteCategory(id: string, actorId: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });
  if (!category) throw new ServiceError("Kategori tidak ditemukan.");
  if (category._count.products > 0) {
    throw new ServiceError(
      `Kategori ${category.name} dipakai oleh ${category._count.products} barang. Pindahkan barang itu ke kategori lain dulu.`,
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.category.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          action: "CATEGORY_DELETE",
          entity: "Category",
          entityId: id,
          detail: { name: category.name },
        },
      });
    });
  } catch (error) {
    if (hasCode(error, "P2003")) throw new ServiceError(`Kategori ${category.name}: ${STILL_USED}`);
    throw error;
  }
}