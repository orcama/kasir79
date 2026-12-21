import { prisma } from "@/lib/prisma";
import { computeRecipeStats } from "@/lib/recipe";

/** Kasir hanya melihat riwayat jika diberi izin; Pemilik selalu boleh. */
export async function canViewSalesHistory(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) return false;
  return user.role === "OWNER" || (user.role === "KASIR" && user.canViewHistory);
}

/** Menu Kasir: hanya produk jadi aktif, berharga jual, dan beresep. Tanpa HPP. */
export async function listMenu() {
  const warehouse = await prisma.warehouse.findUnique({ where: { name: "Gudang Utama" } });
  const warehouseId = warehouse?.id ?? "none";

  const products = await prisma.product.findMany({
    where: {
      kind: "FINISHED_GOOD",
      isActive: true,
      sellingPrice: { not: null },
      recipe: { is: { items: { some: {} } } },
    },
    include: {
      category: true,
      recipe: {
        include: {
          items: { include: { ingredient: { include: { balances: { where: { warehouseId } } } } } },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return products.map((p) => {
    const stats = computeRecipeStats(
      (p.recipe?.items ?? []).map((i) => ({
        baseQuantity: i.baseQuantity.toString(),
        stock: i.ingredient.balances[0]?.quantity.toString() ?? "0",
        avgCost: 0,
      })),
    );
    return {
      id: p.id,
      name: p.name,
      price: p.sellingPrice ?? 0,
      categoryName: p.category?.name ?? "Lainnya",
      maxServings: stats.maxServings,
    };
  });
}

export async function getReceipt(saleId: string) {
  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    include: { items: { include: { product: true } }, payment: true, createdBy: true },
  });
  if (!sale) return null;

  return {
    id: sale.id,
    receiptNo: sale.receiptNo,
    status: sale.status,
    createdAt: sale.createdAt,
    cashierName: sale.createdBy.name,
    totalAmount: sale.totalAmount,
    voidReason: sale.voidReason,
    items: sale.items.map((i) => ({
      id: i.id,
      name: i.product.name,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
    })),
    payment: sale.payment
      ? {
          method: sale.payment.method,
          amountReceived: sale.payment.amountReceived,
          changeAmount: sale.payment.changeAmount,
        }
      : null,
  };
}

export async function listSales() {
  return prisma.sale.findMany({
    take: 50,
    orderBy: { createdAt: "desc" },
    include: { createdBy: true, payment: true, items: { include: { product: true } } },
  });
}