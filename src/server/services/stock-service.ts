import { prisma } from "@/lib/prisma";

export async function listStock(search?: string) {
  const warehouse = await prisma.warehouse.findUnique({ where: { name: "Gudang Utama" } });

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { sku: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    include: {
      baseUnit: true,
      category: true,
      balances: { where: { warehouseId: warehouse?.id ?? "none" } },
    },
    orderBy: { name: "asc" },
  });

  return products.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    categoryName: p.category?.name ?? "-",
    unitName: p.baseUnit.name,
    quantity: Number(p.balances[0]?.quantity ?? 0),
    avgCost: Number(p.balances[0]?.avgCost ?? 0),
    minStock: Number(p.minStock),
  }));
}