import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "./product-service";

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

/**
 * Satu-satunya pintu untuk mengubah stok di luar pembelian.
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
  const key = { productId_warehouseId: { productId: p.productId, warehouseId: p.warehouseId } };

  await tx.stockBalance.upsert({
    where: key,
    update: {},
    create: { productId: p.productId, warehouseId: p.warehouseId },
  });

  // Kunci baris saldo agar transaksi bersamaan tidak saling menimpa.
  const rows = await tx.$queryRaw<LockedBalance[]>`
    SELECT quantity, "avgCost" FROM stock_balances
    WHERE "productId" = ${p.productId} AND "warehouseId" = ${p.warehouseId}
    FOR UPDATE`;
  const oldQty = new Decimal(String(rows[0].quantity));
  const avgCost = new Decimal(String(rows[0].avgCost));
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