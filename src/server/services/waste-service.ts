import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { roundQuantity } from "@/lib/units";
import type { WasteInput } from "@/lib/validators/waste";
import { ServiceError } from "./product-service";
import { changeStock } from "./stock-ledger";

export async function createWaste(input: WasteInput, userId: string) {
  const qty = roundQuantity(new Decimal(String(input.quantity)));
  if (qty.lte(0)) throw new ServiceError("Jumlah terlalu kecil.");

  await prisma.$transaction(async (tx) => {
    const warehouse = await tx.warehouse.findUnique({ where: { name: "Gudang Utama" } });
    if (!warehouse) throw new ServiceError("Gudang Utama belum dibuat. Jalankan pnpm db:seed.");

    const product = await tx.product.findFirst({ where: { id: input.productId, isActive: true } });
    if (!product) throw new ServiceError("Barang tidak ditemukan atau sudah nonaktif.");

    await changeStock(tx, {
      productId: product.id,
      warehouseId: warehouse.id,
      delta: qty.neg(),
      type: "WASTE",
      note: input.reason,
      userId,
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: "WASTE_CREATE",
        entity: "Product",
        entityId: product.id,
        detail: { quantity: qty.toString(), reason: input.reason },
      },
    });
  });
}

export async function listWaste() {
  return prisma.stockMovement.findMany({
    where: { type: "WASTE" },
    take: 30,
    orderBy: { createdAt: "desc" },
    include: { product: { include: { baseUnit: true } }, createdBy: true },
  });
}