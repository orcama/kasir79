import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "./product-service";
import { movingAverage } from "@/lib/costing";

export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export type MovementTypeName =
  | "PURCHASE_IN"
  | "PRODUCTION_OUT"
  | "PRODUCTION_IN"
  | "PRODUCTION_WASTE"
  | "SALE_OUT"
  | "SALE_VOID_IN"
  | "WASTE"
  | "ADJUSTMENT";

type LockedBalance = { quantity: unknown; avgCost: unknown };

/** Pastikan baris saldo ada, lalu kunci agar transaksi bersamaan tidak saling menimpa. */
export async function lockBalance(tx: Tx, productId: string, warehouseId: string) {
  const key = { productId_warehouseId: { productId, warehouseId } };

  await tx.stockBalance.upsert({
    where: key,
    update: {},
    create: { productId, warehouseId },
  });

  const rows = await tx.$queryRaw<LockedBalance[]>`
    SELECT quantity, "avgCost" FROM stock_balances
    WHERE "productId" = ${productId} AND "warehouseId" = ${warehouseId}
    FOR UPDATE`;

  return {
    key,
    oldQty: new Decimal(String(rows[0].quantity)),
    avgCost: new Decimal(String(rows[0].avgCost)),
  };
}

/**
 * Pintu untuk mengubah stok di luar pembelian.
 * delta positif = masuk, negatif = keluar (satuan dasar).
 * Harus dipanggil di dalam prisma.$transaction.
 */
export async function changeStock(
  tx: Tx,
  p: {
    productId: string;
    warehouseId: string;
    delta: Decimal;
    type: MovementTypeName;
    refType?: string;
    refId?: string;
    note?: string;
    userId: string;
  },
) {
  const { key, oldQty, avgCost } = await lockBalance(tx, p.productId, p.warehouseId);
  const newQty = oldQty.plus(p.delta);

  if (newQty.lt(0)) {
    throw new ServiceError(`Stok tidak cukup. Stok tersedia ${oldQty.toString()}.`);
  }

  await tx.stockBalance.update({ where: key, data: { quantity: newQty.toString() } });
  await tx.stockMovement.create({
    data: {
      productId: p.productId,
      warehouseId: p.warehouseId,
      type: p.type,
      quantity: p.delta.toString(),
      unitCost: avgCost.toString(),
      refType: p.refType ?? null,
      refId: p.refId ?? null,
      note: p.note ?? null,
      createdById: p.userId,
    },
  });

  return { oldQty, newQty, avgCost };
}

/**
 * Setel stok ke hasil hitungan fisik (Cek Stok).
 * Ditolak jika stok berubah sejak pengguna melihatnya, atau jika ada selisih tanpa alasan.
 */
export async function adjustToActual(
  tx: Tx,
  p: {
    productId: string;
    productName: string;
    warehouseId: string;
    actualQty: Decimal;
    expectedOldQty: Decimal;
    reason?: string;
    refType: string;
    refId: string;
    userId: string;
  },
) {
  const { key, oldQty, avgCost } = await lockBalance(tx, p.productId, p.warehouseId);

  if (!oldQty.equals(p.expectedOldQty)) {
    throw new ServiceError(
      `Stok ${p.productName} berubah sejak halaman dibuka (sekarang ${oldQty.toString()}). Muat ulang halaman lalu hitung ulang.`,
    );
  }

  const delta = p.actualQty.minus(oldQty);
  if (delta.isZero()) return { oldQty, delta };

  if (!p.reason) {
    throw new ServiceError(`Alasan wajib diisi untuk ${p.productName} karena ada selisih.`);
  }

  await tx.stockBalance.update({ where: key, data: { quantity: p.actualQty.toString() } });
  await tx.stockMovement.create({
    data: {
      productId: p.productId,
      warehouseId: p.warehouseId,
      type: "ADJUSTMENT",
      quantity: delta.toString(),
      unitCost: avgCost.toString(),
      refType: p.refType,
      refId: p.refId,
      note: p.reason,
      createdById: p.userId,
    },
  });

  return { oldQty, delta };
}

/**
 * Stok masuk dengan biaya per satuan tertentu; HPP rata-rata bergerak diperbarui.
 * Dipakai untuk hasil pengolahan.
 */
export async function receiveStock(
  tx: Tx,
  p: {
    productId: string;
    warehouseId: string;
    quantity: Decimal;
    unitCost: Decimal;
    type: MovementTypeName;
    refType?: string;
    refId?: string;
    note?: string;
    userId: string;
  },
) {
  const { key, oldQty, avgCost } = await lockBalance(tx, p.productId, p.warehouseId);
  const newAvg = movingAverage(oldQty, avgCost, p.quantity, p.unitCost);
  const newQty = oldQty.plus(p.quantity);

  await tx.stockBalance.update({
    where: key,
    data: { quantity: newQty.toString(), avgCost: newAvg.toString() },
  });
  await tx.stockMovement.create({
    data: {
      productId: p.productId,
      warehouseId: p.warehouseId,
      type: p.type,
      quantity: p.quantity.toString(),
      unitCost: p.unitCost.toString(),
      refType: p.refType ?? null,
      refId: p.refId ?? null,
      note: p.note ?? null,
      createdById: p.userId,
    },
  });

  return { oldQty, newQty, avgCost: newAvg };
}