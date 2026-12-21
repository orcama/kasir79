import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { roundQuantity } from "@/lib/units";
import type { ProductionInput } from "@/lib/validators/production";
import { ServiceError } from "./product-service";
import { changeStock, lockBalance, receiveStock } from "./stock-ledger";

export async function createProduction(input: ProductionInput, userId: string) {
  const existing = await prisma.productionBatch.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) return existing;

  if (input.inputProductId === input.outputProductId) {
    throw new ServiceError("Bahan dan hasil olahan harus barang yang berbeda.");
  }

  const inQty = roundQuantity(new Decimal(String(input.inputQty)));
  const outQty = roundQuantity(new Decimal(String(input.outputQty)));
  if (inQty.lte(0) || outQty.lte(0)) throw new ServiceError("Jumlah terlalu kecil.");
  if (outQty.gt(inQty)) {
    throw new ServiceError("Hasil tidak boleh lebih besar dari bahan yang dipakai.");
  }
  const wasteQty = inQty.minus(outQty);

  try {
    return await prisma.$transaction(async (tx) => {
      const warehouse = await tx.warehouse.findUnique({ where: { name: "Gudang Utama" } });
      if (!warehouse) throw new ServiceError("Gudang Utama belum dibuat. Jalankan pnpm db:seed.");

      const inputProduct = await tx.product.findFirst({
        where: { id: input.inputProductId, isActive: true },
      });
      const outputProduct = await tx.product.findFirst({
        where: { id: input.outputProductId, isActive: true },
      });
      if (!inputProduct || !outputProduct) {
        throw new ServiceError("Barang tidak ditemukan atau sudah nonaktif.");
      }
      if (inputProduct.baseUnitId !== outputProduct.baseUnitId) {
        throw new ServiceError("Bahan dan hasil olahan harus memakai satuan dasar yang sama.");
      }

      // Kunci kedua saldo dengan urutan tetap agar dua pengolahan bersamaan tidak saling menunggu.
      const locked = new Map<string, Awaited<ReturnType<typeof lockBalance>>>();
      for (const id of [inputProduct.id, outputProduct.id].sort()) {
        locked.set(id, await lockBalance(tx, id, warehouse.id));
      }
      const inputBalance = locked.get(inputProduct.id)!;
      if (inputBalance.oldQty.lt(inQty)) {
        throw new ServiceError(
          `Stok ${inputProduct.name} tidak cukup. Tersedia ${inputBalance.oldQty.toString()}, dibutuhkan ${inQty.toString()}.`,
        );
      }

      // Seluruh biaya bahan (termasuk yang menyusut) dibebankan ke hasil.
      const totalCost = inQty.mul(inputBalance.avgCost);
      const outputUnitCost = totalCost.div(outQty).toDecimalPlaces(6, Decimal.ROUND_HALF_UP);

      const batch = await tx.productionBatch.create({
        data: {
          warehouseId: warehouse.id,
          inputProductId: inputProduct.id,
          outputProductId: outputProduct.id,
          inputQty: inQty.toString(),
          outputQty: outQty.toString(),
          wasteQty: wasteQty.toString(),
          inputCost: totalCost.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber(),
          note: input.note ?? null,
          idempotencyKey: input.idempotencyKey,
          createdById: userId,
        },
      });

      await changeStock(tx, {
        productId: inputProduct.id,
        warehouseId: warehouse.id,
        delta: outQty.neg(),
        type: "PRODUCTION_OUT",
        refType: "ProductionBatch",
        refId: batch.id,
        note: `Diolah menjadi ${outputProduct.name}`,
        userId,
      });

      if (wasteQty.gt(0)) {
        await changeStock(tx, {
          productId: inputProduct.id,
          warehouseId: warehouse.id,
          delta: wasteQty.neg(),
          type: "PRODUCTION_WASTE",
          refType: "ProductionBatch",
          refId: batch.id,
          note: "Susut pengolahan",
          userId,
        });
      }

      await receiveStock(tx, {
        productId: outputProduct.id,
        warehouseId: warehouse.id,
        quantity: outQty,
        unitCost: outputUnitCost,
        type: "PRODUCTION_IN",
        refType: "ProductionBatch",
        refId: batch.id,
        note: `Hasil olahan dari ${inputProduct.name}`,
        userId,
      });

      await tx.auditLog.create({
        data: {
          userId,
          action: "PRODUCTION_CREATE",
          entity: "ProductionBatch",
          entityId: batch.id,
          detail: {
            input: inputProduct.name,
            output: outputProduct.name,
            inputQty: inQty.toString(),
            outputQty: outQty.toString(),
            wasteQty: wasteQty.toString(),
          },
        },
      });

      return batch;
    });
  } catch (error) {
    // Klik ganda yang lolos bersamaan: kembalikan pengolahan yang sudah terbuat.
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
      const again = await prisma.productionBatch.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (again) return again;
    }
    throw error;
  }
}

export async function listProductions() {
  return prisma.productionBatch.findMany({
    take: 30,
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: true,
      inputProduct: { include: { baseUnit: true } },
      outputProduct: true,
    },
  });
}