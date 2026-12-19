import { prisma } from "@/lib/prisma";
import { createPurchase } from "@/server/services/purchase-service";

export async function resetDb() {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = rows.map((r) => `"${r.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

export async function seedBasics() {
  const user = await prisma.user.create({
    data: {
      name: "Admin Tes",
      email: "tes@test.local",
      username: "tes",
      passwordHash: "x",
      role: "ADMIN_GUDANG",
    },
  });
  const warehouse = await prisma.warehouse.create({ data: { name: "Gudang Utama" } });
  const kg = await prisma.unit.create({ data: { name: "Kg", symbol: "kg" } });
  const dus = await prisma.unit.create({ data: { name: "Dus", symbol: "dus" } });
  // Satuan yang sengaja tidak punya aturan konversi untuk Kentang.
  const jeriken = await prisma.unit.create({ data: { name: "Jeriken", symbol: "jrk" } });
  const potato = await prisma.product.create({
    data: { sku: "BB-KENTANG", name: "Kentang", kind: "RAW_MATERIAL", baseUnitId: kg.id, minStock: 10 },
  });
  await prisma.unitConversion.create({ data: { productId: potato.id, unitId: dus.id, factor: 20 } });

  return { user, warehouse, kg, dus, jeriken, potato };
}

export type Ctx = Awaited<ReturnType<typeof seedBasics>>;

let counter = 0;
export const newKey = () => `tes-key-${Date.now()}-${counter++}`;

export function purchaseInput(
  ctx: Ctx,
  items: Array<{ unitId: string; quantity: number; unitPrice: number }>,
  key: string = newKey(),
) {
  return {
    supplierName: "Toko Tani",
    date: new Date("2026-12-19T00:00:00+07:00"),
    note: undefined,
    idempotencyKey: key,
    items: items.map((i) => ({ productId: ctx.potato.id, ...i })),
  };
}

/** Isi stok Kentang sebanyak `kg` Kg dengan harga Rp 15.000 per Kg. */
export async function stockUp(ctx: Ctx, kg: number) {
  await createPurchase(
    purchaseInput(ctx, [{ unitId: ctx.kg.id, quantity: kg, unitPrice: 15000 }]),
    ctx.user.id,
  );
}

export async function balanceOf(productId: string, warehouseId: string) {
  const b = await prisma.stockBalance.findUnique({
    where: { productId_warehouseId: { productId, warehouseId } },
  });
  return { quantity: b ? b.quantity.toString() : "0", avgCost: b ? b.avgCost.toString() : "0" };
}