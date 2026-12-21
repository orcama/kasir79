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

  const cooked = await prisma.product.create({ data: { sku: "BS-KENTANG", name: "Kentang siap masak", kind: "SEMI_FINISHED", baseUnitId: kg.id },});

  const owner = await prisma.user.create({
    data: {
      name: "Pemilik Tes",
      email: "owner@test.local",
      username: "owner-tes",
      passwordHash: "x",
      role: "OWNER",
    },
  });
  const gram = await prisma.unit.create({ data: { name: "Gram", symbol: "g" } });
  const porsi = await prisma.unit.create({ data: { name: "Porsi", symbol: "porsi" } });
  // 1 Gram = 0,001 Kg untuk Kentang siap masak
  await prisma.unitConversion.create({ data: { productId: cooked.id, unitId: gram.id, factor: "0.001" } });
  const fries = await prisma.product.create({
    data: {
      sku: "PJ-KENTANG-GORENG",
      name: "Kentang Goreng",
      kind: "FINISHED_GOOD",
      baseUnitId: porsi.id,
      sellingPrice: 15000,
    },
  });

  return { user, owner, warehouse, kg, dus, jeriken, gram, porsi, potato, cooked, fries };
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

export async function setBalance(ctx: Ctx, productId: string, quantity: number, avgCost: number) {
  await prisma.stockBalance.upsert({
    where: { productId_warehouseId: { productId, warehouseId: ctx.warehouse.id } },
    update: { quantity: String(quantity), avgCost: String(avgCost) },
    create: {
      productId,
      warehouseId: ctx.warehouse.id,
      quantity: String(quantity),
      avgCost: String(avgCost),
    },
  });
}

/** Siapkan Kentang Goreng yang siap dijual: resep, stok bahan, dan seorang Kasir. */
export async function seedSelling(ctx: Ctx) {
  const pcs = await prisma.unit.create({ data: { name: "Pcs", symbol: "pcs" } });
  const kemasan = await prisma.product.create({
    data: { sku: "KM-KOTAK", name: "Kemasan Kotak", kind: "PACKAGING", baseUnitId: pcs.id },
  });
  await setBalance(ctx, ctx.cooked.id, 8, 18750);
  await setBalance(ctx, kemasan.id, 100, 500);

  await prisma.recipe.create({
    data: {
      productId: ctx.fries.id,
      updatedById: ctx.owner.id,
      items: {
        create: [
          { ingredientId: ctx.cooked.id, unitId: ctx.gram.id, position: 0, quantity: "150", baseQuantity: "0.15" },
          { ingredientId: kemasan.id, unitId: pcs.id, position: 1, quantity: "1", baseQuantity: "1" },
        ],
      },
    },
  });

  const cashier = await prisma.user.create({
    data: {
      name: "Kasir Tes",
      email: "kasir@test.local",
      username: "kasir-tes",
      passwordHash: "x",
      role: "KASIR",
    },
  });

  return { pcs, kemasan, cashier };
}