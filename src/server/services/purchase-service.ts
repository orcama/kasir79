import Decimal from "decimal.js";
import { costPerBaseUnit, lineTotal, movingAverage } from "@/lib/costing";
import { prisma } from "@/lib/prisma";
import { ConversionError, roundQuantity, toBaseQuantity } from "@/lib/units";
import type { PurchaseInput } from "@/lib/validators/purchase";
import { ServiceError } from "./product-service";
import { STOCKED_PRODUCTS } from "@/lib/stockable";

const WAREHOUSE_NAME = "Gudang Utama";

type LockedBalance = { quantity: unknown; avgCost: unknown };

export async function listPurchaseFormData() {
  const [products, suppliers] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, AND: [STOCKED_PRODUCTS] },
      include: { baseUnit: true, conversions: { include: { unit: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.supplier.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);

  return {
    supplierNames: suppliers.map((s) => s.name),
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      baseUnitName: p.baseUnit.name,
      units: [
        { id: p.baseUnitId, name: p.baseUnit.name, factor: "1" },
        ...p.conversions.map((c) => ({ id: c.unitId, name: c.unit.name, factor: c.factor.toString() })),
      ],
    })),
  };
}

export async function listPurchases() {
  return prisma.purchase.findMany({
    take: 50,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: {
      supplier: true,
      createdBy: true,
      items: { include: { product: true, unit: true } },
    },
  });
}

export async function createPurchase(input: PurchaseInput, userId: string) {
  const existing = await prisma.purchase.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) return existing;

  try {
    return await prisma.$transaction(async (tx) => {
      const warehouse = await tx.warehouse.findUnique({ where: { name: WAREHOUSE_NAME } });
      if (!warehouse) throw new ServiceError("Gudang Utama belum dibuat. Jalankan pnpm db:seed.");

      const supplier = await tx.supplier.upsert({
        where: { name: input.supplierName },
        update: {},
        create: { name: input.supplierName },
      });

      const productIds = [...new Set(input.items.map((i) => i.productId))];
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        include: { conversions: true },
      });
      const byId = new Map(products.map((p) => [p.id, p]));

      const lines = input.items.map((item, index) => {
        const label = `Baris ${index + 1}`;
        const product = byId.get(item.productId);
        if (!product) throw new ServiceError(`${label}: barang tidak ditemukan atau sudah nonaktif.`);

        let baseQuantity: Decimal;
        try {
          baseQuantity = roundQuantity(
            toBaseQuantity(
              item.quantity,
              item.unitId,
              product.baseUnitId,
              product.conversions.map((c) => ({ unitId: c.unitId, factor: c.factor.toString() })),
            ),
          );
        } catch (error) {
          if (error instanceof ConversionError) {
            throw new ServiceError(`${label} (${product.name}): ${error.message}`);
          }
          throw error;
        }
        if (baseQuantity.lte(0)) {
          throw new ServiceError(`${label} (${product.name}): jumlah terlalu kecil.`);
        }

        const total = lineTotal(item.quantity, item.unitPrice);
        return { item, product, baseQuantity, total, costPerBase: costPerBaseUnit(total, baseQuantity) };
      });

      const purchase = await tx.purchase.create({
        data: {
          supplierId: supplier.id,
          date: input.date,
          note: input.note ?? null,
          totalCost: lines.reduce((sum, l) => sum + l.total, 0),
          idempotencyKey: input.idempotencyKey,
          createdById: userId,
          items: {
            create: lines.map((l) => ({
              productId: l.product.id,
              unitId: l.item.unitId,
              quantity: l.item.quantity.toString(),
              baseQuantity: l.baseQuantity.toString(),
              unitPrice: l.item.unitPrice,
              totalPrice: l.total,
              costPerBase: l.costPerBase.toString(),
            })),
          },
        },
      });

      for (const l of lines) {
        const key = { productId_warehouseId: { productId: l.product.id, warehouseId: warehouse.id } };

        await tx.stockBalance.upsert({
          where: key,
          update: {},
          create: { productId: l.product.id, warehouseId: warehouse.id },
        });

        // Kunci baris saldo agar dua transaksi bersamaan tidak saling menimpa.
        const rows = await tx.$queryRaw<LockedBalance[]>`
          SELECT quantity, "avgCost" FROM stock_balances
          WHERE "productId" = ${l.product.id} AND "warehouseId" = ${warehouse.id}
          FOR UPDATE`;
        const row = rows[0];
        const oldQty = new Decimal(String(row.quantity));
        const oldAvg = new Decimal(String(row.avgCost));
        const newAvg = movingAverage(oldQty, oldAvg, l.baseQuantity, l.costPerBase);

        await tx.stockBalance.update({
          where: key,
          data: {
            quantity: oldQty.plus(l.baseQuantity).toString(),
            avgCost: newAvg.toString(),
          },
        });

        await tx.stockMovement.create({
          data: {
            productId: l.product.id,
            warehouseId: warehouse.id,
            type: "PURCHASE_IN",
            quantity: l.baseQuantity.toString(),
            unitCost: l.costPerBase.toString(),
            refType: "Purchase",
            refId: purchase.id,
            createdById: userId,
          },
        });

        await tx.product.update({
          where: { id: l.product.id },
          data: { purchasePrice: l.costPerBase.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber() },
        });
      }

      await tx.auditLog.create({
        data: {
          userId,
          action: "PURCHASE_CREATE",
          entity: "Purchase",
          entityId: purchase.id,
          detail: { supplier: supplier.name, totalCost: purchase.totalCost, items: lines.length },
        },
      });

      return purchase;
    });
  } catch (error) {
    // Klik ganda yang lolos bersamaan: kembalikan pembelian yang sudah terbuat.
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
      const again = await prisma.purchase.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (again) return again;
    }
    throw error;
  }
}