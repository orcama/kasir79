import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { roundQuantity } from "@/lib/units";
import type { OpnameInput } from "@/lib/validators/opname";
import { ServiceError } from "./product-service";
import { adjustToActual } from "./stock-ledger";

export async function createOpname(input: OpnameInput, userId: string) {
  const existing = await prisma.stockOpname.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) return existing;

  const ids = input.items.map((i) => i.productId);
  if (new Set(ids).size !== ids.length) {
    throw new ServiceError("Ada barang yang dihitung dua kali. Muat ulang halaman lalu coba lagi.");
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const warehouse = await tx.warehouse.findUnique({ where: { name: "Gudang Utama" } });
        if (!warehouse) throw new ServiceError("Gudang Utama belum dibuat. Jalankan pnpm db:seed.");

        const opname = await tx.stockOpname.create({
          data: {
            warehouseId: warehouse.id,
            note: input.note ?? null,
            idempotencyKey: input.idempotencyKey,
            createdById: userId,
          },
        });

        // Urutan tetap agar dua cek stok bersamaan tidak saling mengunci.
        const sorted = [...input.items].sort((a, b) => a.productId.localeCompare(b.productId));
        let adjusted = 0;

        for (const item of sorted) {
          const product = await tx.product.findFirst({ where: { id: item.productId, isActive: true } });
          if (!product) throw new ServiceError("Ada barang yang tidak ditemukan atau sudah nonaktif.");

          const actual = roundQuantity(new Decimal(String(item.actualQty)));
          const expected = roundQuantity(new Decimal(String(item.expectedQty)));

          const result = await adjustToActual(tx, {
            productId: product.id,
            productName: product.name,
            warehouseId: warehouse.id,
            actualQty: actual,
            expectedOldQty: expected,
            reason: item.reason,
            refType: "StockOpname",
            refId: opname.id,
            userId,
          });
          if (!result.delta.isZero()) adjusted++;

          await tx.stockOpnameItem.create({
            data: {
              opnameId: opname.id,
              productId: product.id,
              systemQty: result.oldQty.toString(),
              actualQty: actual.toString(),
              difference: result.delta.toString(),
              reason: item.reason ?? null,
            },
          });
        }

        await tx.auditLog.create({
          data: {
            userId,
            action: "STOCK_OPNAME_CREATE",
            entity: "StockOpname",
            entityId: opname.id,
            detail: { counted: sorted.length, adjusted },
          },
        });

        return opname;
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    // Klik ganda yang lolos bersamaan: kembalikan cek stok yang sudah terbuat.
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
      const again = await prisma.stockOpname.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (again) return again;
    }
    throw error;
  }
}

export async function listOpnames() {
  return prisma.stockOpname.findMany({
    take: 20,
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: true,
      items: { include: { product: { include: { baseUnit: true } } } },
    },
  });
}