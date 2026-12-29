import { prisma } from "@/lib/prisma";
import { computeRecipeStats } from "@/lib/recipe";

/** Kasir hanya melihat riwayat jika diberi izin; Pemilik selalu boleh. */
export async function canViewSalesHistory(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) return false;
  return user.role === "OWNER" || (user.role === "KASIR" && user.canViewHistory);
}

/** Menu Kasir: produk jadi aktif berharga jual. Beresep dijual dari bahannya, tanpa resep dari stoknya sendiri. Tanpa HPP. */
export async function listMenu() {
  const warehouse = await prisma.warehouse.findUnique({ where: { name: "Gudang Utama" } });
  const warehouseId = warehouse?.id ?? "none";

  const products = await prisma.product.findMany({
    where: { kind: "FINISHED_GOOD", isActive: true, sellingPrice: { not: null } },
    include: {
      category: true,
      balances: { where: { warehouseId } },
      recipe: {
        include: {
          items: { include: { ingredient: { include: { balances: { where: { warehouseId } } } } } },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return products.map((p) => {
    const recipeItems = p.recipe?.items ?? [];
    const maxServings =
      recipeItems.length === 0
        ? Math.max(0, Math.floor(Number(p.balances[0]?.quantity.toString() ?? "0")))
        : computeRecipeStats(
            recipeItems.map((i) => ({
              baseQuantity: i.baseQuantity.toString(),
              stock: i.ingredient.balances[0]?.quantity.toString() ?? "0",
              avgCost: 0,
            })),
          ).maxServings;
    return {
      id: p.id,
      name: p.name,
      price: p.sellingPrice ?? 0,
      categoryName: p.category?.name ?? "Lainnya",
      maxServings,
      offersTemperature: p.offersTemperature,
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
      temperature: i.temperature,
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