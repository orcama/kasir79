import { prisma } from "@/lib/prisma";
import { STOCKED_PRODUCTS } from "@/lib/stockable";

export async function listStock(search?: string) {
  const warehouse = await prisma.warehouse.findUnique({ where: { name: "Gudang Utama" } });

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      AND: [STOCKED_PRODUCTS],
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

const PAGE_SIZE = 50;

const MOVEMENT_TYPES = [
  "PURCHASE_IN",
  "PRODUCTION_OUT",
  "PRODUCTION_IN",
  "PRODUCTION_WASTE",
  "SALE_OUT",
  "SALE_VOID_IN",
  "WASTE",
  "ADJUSTMENT",
] as const;
export type MovementFilterType = (typeof MOVEMENT_TYPES)[number];

export function parseMovementType(value?: string): MovementFilterType | undefined {
  return MOVEMENT_TYPES.find((t) => t === value);
}

function jakartaDate(value: string | undefined, endOfDay: boolean): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00"}+07:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function listMovements(opts: {
  q?: string;
  type?: MovementFilterType;
  from?: string;
  to?: string;
  page: number;
}) {
  const from = jakartaDate(opts.from, false);
  const to = jakartaDate(opts.to, true);

  const where = {
    ...(opts.type ? { type: opts.type } : {}),
    ...(opts.q ? { product: { name: { contains: opts.q, mode: "insensitive" as const } } } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.stockMovement.count({ where }),
    prisma.stockMovement.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (opts.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { product: { include: { baseUnit: true } }, createdBy: true },
    }),
  ]);

  return { total, rows, pageSize: PAGE_SIZE };
}