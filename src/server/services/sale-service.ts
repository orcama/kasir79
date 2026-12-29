import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import {
  formatReceiptNo,
  jakartaDateKey,
  PaymentError,
  type PaymentMethodName,
  settlePayment,
} from "@/lib/sales";
import { roundQuantity } from "@/lib/units";
import { ServiceError } from "./product-service";
import { changeStock, lockBalance } from "./stock-ledger";

const WAREHOUSE_NAME = "Gudang Utama";

export type SaleInput = {
  idempotencyKey: string;
  items: Array<{ productId: string; quantity: number; temperature?: "HOT" | "COLD" }>;
  paymentMethod: PaymentMethodName;
  amountReceived?: number;
  paymentNote?: string;
};

export async function createSale(input: SaleInput, userId: string) {
  const existing = await prisma.sale.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return existing;

  // Gabungkan baris yang sama (produk sama dan pilihan sama).
  const qtyByLine = new Map<string, { productId: string; temperature: "HOT" | "COLD" | null; qty: number }>();
  for (const item of input.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new ServiceError("Jumlah produk harus bilangan bulat minimal 1.");
    }
    const temperature = item.temperature ?? null;
    const lineKey = `${item.productId}|${temperature ?? ""}`;
    const current = qtyByLine.get(lineKey);
    qtyByLine.set(lineKey, {
      productId: item.productId,
      temperature,
      qty: (current?.qty ?? 0) + item.quantity,
    });
  }
  if (qtyByLine.size === 0) throw new ServiceError("Keranjang masih kosong.");
  for (const line of qtyByLine.values()) {
    if (line.qty > 999) throw new ServiceError("Jumlah per produk maksimal 999.");
  }
  const productIds = [...new Set([...qtyByLine.values()].map((l) => l.productId))];

  try {
    return await prisma.$transaction(async (tx) => {
      const warehouse = await tx.warehouse.findUnique({ where: { name: WAREHOUSE_NAME } });
      if (!warehouse) throw new ServiceError("Gudang Utama belum dibuat. Jalankan pnpm db:seed.");

      const products = await tx.product.findMany({
        where: { id: { in: productIds }, isActive: true, kind: "FINISHED_GOOD" },
        include: { recipe: { include: { items: true } } },
      });
      const byId = new Map(products.map((p) => [p.id, p]));

      const lines = [...qtyByLine.values()].map(({ productId, temperature, qty }) => {
        const product = byId.get(productId);
        if (!product) throw new ServiceError("Ada produk yang tidak ditemukan atau sudah tidak dijual.");
        if (product.offersTemperature && !temperature) {
          throw new ServiceError(`Pilih Hangat atau Dingin untuk ${product.name}.`);
        }
        if (!product.offersTemperature && temperature) {
          throw new ServiceError(`${product.name} tidak punya pilihan Hangat atau Dingin.`);
        }
        if (product.sellingPrice === null) {
          throw new ServiceError(`${product.name} belum punya harga jual.`);
        }
        const fromRecipe = (product.recipe?.items ?? []).map((i) => ({
            ingredientId: i.ingredientId,
            baseQuantity: i.baseQuantity.toString(),
        }));
        // Tanpa resep: dijual dari stoknya sendiri, 1 satuan dasar per porsi.
        const direct = fromRecipe.length === 0;
        return {
          product,
          temperature,
          qty,
          price: product.sellingPrice,
          direct,
          recipeItems: direct ? [{ ingredientId: product.id, baseQuantity: "1" }] : fromRecipe,
        };
      });

      const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);

      let settled: { amountReceived: number; change: number };
      try {
        settled = settlePayment(total, input.paymentMethod, input.amountReceived);
      } catch (error) {
        if (error instanceof PaymentError) throw new ServiceError(error.message);
        throw error;
      }
      
      const directIds = new Set(lines.filter((l) => l.direct).map((l) => l.product.id));

      // Total kebutuhan tiap bahan untuk seluruh keranjang.
      const need = new Map<string, Decimal>();
      for (const l of lines) {
        for (const ri of l.recipeItems) {
          const add = new Decimal(ri.baseQuantity.toString()).mul(l.qty);
          need.set(ri.ingredientId, (need.get(ri.ingredientId) ?? new Decimal(0)).plus(add));
        }
      }

      // Kunci saldo semua bahan dengan urutan tetap agar transaksi bersamaan tidak saling menunggu.
      const ingredientIds = [...need.keys()].sort();
      const locked = new Map<string, Awaited<ReturnType<typeof lockBalance>>>();
      for (const id of ingredientIds) {
        locked.set(id, await lockBalance(tx, id, warehouse.id));
      }

      const ingredients = await tx.product.findMany({ where: { id: { in: ingredientIds } } });
      const nameById = new Map(ingredients.map((p) => [p.id, p.name]));
      for (const id of ingredientIds) {
        const needed = roundQuantity(need.get(id)!);
        const have = locked.get(id)!.oldQty;
        if (have.lt(needed)) {
          throw new ServiceError(
            `${directIds.has(id) ? "Stok" : "Bahan"} ${nameById.get(id) ?? ""} tidak cukup untuk pesanan ini (tersedia ${have.toString()}, dibutuhkan ${needed.toString()}).`,          );
        }
      }

      // HPP per baris memakai rata-rata bergerak saat ini (sudah terkunci).
      const costOf = (recipeItems: (typeof lines)[number]["recipeItems"], qty: number) =>
        recipeItems
          .reduce(
            (sum, ri) =>
              sum.plus(
                new Decimal(ri.baseQuantity.toString()).mul(qty).mul(locked.get(ri.ingredientId)!.avgCost),
              ),
            new Decimal(0),
          )
          .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
          .toNumber();

      const dateKey = jakartaDateKey(new Date());
      const counter = await tx.saleCounter.upsert({
        where: { dateKey },
        update: { last: { increment: 1 } },
        create: { dateKey, last: 1 },
      });

      const sale = await tx.sale.create({
        data: {
          receiptNo: formatReceiptNo(dateKey, counter.last),
          totalAmount: total,
          idempotencyKey: input.idempotencyKey,
          createdById: userId,
          items: {
            create: lines.map((l) => ({
              productId: l.product.id,
              temperature: l.temperature,
              quantity: l.qty,
              unitPrice: l.price,
              lineTotal: l.price * l.qty,
              costTotal: costOf(l.recipeItems, l.qty),
            })),
          },
          payment: {
            create: {
              method: input.paymentMethod,
              amountDue: total,
              amountReceived: settled.amountReceived,
              changeAmount: settled.change,
              note: input.paymentNote ?? null,
            },
          },
        },
      });

      for (const id of ingredientIds) {
        const qty = roundQuantity(need.get(id)!);
        if (qty.lte(0)) continue;
        await changeStock(tx, {
          productId: id,
          warehouseId: warehouse.id,
          delta: qty.neg(),
          type: "SALE_OUT",
          refType: "Sale",
          refId: sale.id,
          note: `Penjualan ${sale.receiptNo}`,
          userId,
        });
      }

      return sale;
    });
  } catch (error) {
    // Klik ganda yang lolos bersamaan: kembalikan transaksi yang sudah terbuat.
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
      const again = await prisma.sale.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (again) return again;
    }
    throw error;
  }
}

/** Pemilik selalu boleh; Kasir hanya jika diberi izin oleh Pemilik. */
export async function canVoidSales(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) return false;
  return user.role === "OWNER" || (user.role === "KASIR" && user.canVoidSales);
}

export async function voidSale(saleId: string, reason: string, userId: string) {
  if (!(await canVoidSales(userId))) {
    throw new ServiceError("Anda belum diberi izin membatalkan transaksi. Hubungi Pemilik.");
  }
  const cleaned = reason.trim();
  if (cleaned.length < 3) {
    throw new ServiceError("Alasan pembatalan wajib diisi (minimal 3 huruf).");
  }

  return prisma.$transaction(async (tx) => {
    // Penjaga atomik: hanya satu pembatalan yang bisa menang.
    const result = await tx.sale.updateMany({
      where: { id: saleId, status: "COMPLETED" },
      data: { status: "VOIDED", voidReason: cleaned, voidedAt: new Date(), voidedById: userId },
    });
    if (result.count === 0) {
      const exists = await tx.sale.findUnique({ where: { id: saleId } });
      throw new ServiceError(exists ? "Transaksi ini sudah dibatalkan." : "Transaksi tidak ditemukan.");
    }

    const sale = await tx.sale.findUniqueOrThrow({ where: { id: saleId } });
    const movements = await tx.stockMovement.findMany({
      where: { refType: "Sale", refId: saleId, type: "SALE_OUT" },
      orderBy: { productId: "asc" },
    });

    for (const m of movements) {
      await changeStock(tx, {
        productId: m.productId,
        warehouseId: m.warehouseId,
        delta: new Decimal(m.quantity.toString()).neg(),
        type: "SALE_VOID_IN",
        refType: "Sale",
        refId: saleId,
        note: `Pembatalan ${sale.receiptNo}: ${cleaned}`,
        userId,
      });
    }

    await tx.auditLog.create({
      data: {
        userId,
        action: "SALE_VOID",
        entity: "Sale",
        entityId: saleId,
        detail: { receiptNo: sale.receiptNo, reason: cleaned, totalAmount: sale.totalAmount },
      },
    });

    return sale;
  });
}