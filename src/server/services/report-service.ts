import { stockStatus } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  addMonths,
  buildDailySeries,
  buildMonthlySeries,
  dayStart,
  jakartaToday,
  type SeriesRow,
} from "@/lib/report";
import { listStock } from "./stock-service";

type RawRow = { period: string; total: number; count: number };

export async function getDashboard() {
  const today = jakartaToday();
  const todayRange = { gte: dayStart(today), lt: dayStart(addDays(today, 1)) };
  const tomorrow = dayStart(addDays(today, 1));

  const last30Start = dayStart(addDays(today, -29));
  const thisMonth = today.slice(0, 7);
  const monthlyStart = dayStart(`${addMonths(thisMonth, -11)}-01`);

  const [salesAgg, itemsAgg, voidedCount, topGroups, dailyRaw, monthlyRaw, stock, activity] = await Promise.all([
    prisma.sale.aggregate({
      where: { status: "COMPLETED", createdAt: todayRange },
      _sum: { totalAmount: true },
      _count: { _all: true },
    }),
    prisma.saleItem.aggregate({
      where: { sale: { status: "COMPLETED", createdAt: todayRange } },
      _sum: { costTotal: true },
    }),
    prisma.sale.count({ where: { status: "VOIDED", createdAt: todayRange } }),
    prisma.saleItem.groupBy({
      by: ["productId"],
      where: { sale: { status: "COMPLETED", createdAt: { gte: last30Start, lt: tomorrow } } },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    // createdAt disimpan UTC tanpa zona waktu: baca sebagai UTC dulu, baru ubah ke WIB.
    prisma.$queryRaw<RawRow[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS period,
             COALESCE(SUM("totalAmount"), 0)::float8 AS total,
             COUNT(*)::int AS count
      FROM sales
      WHERE status = 'COMPLETED' AND "createdAt" >= ${last30Start.toISOString()}::timestamp
      GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw<RawRow[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS period,
             COALESCE(SUM("totalAmount"), 0)::float8 AS total,
             COUNT(*)::int AS count
      FROM sales
      WHERE status = 'COMPLETED' AND "createdAt" >= ${monthlyStart.toISOString()}::timestamp
      GROUP BY 1 ORDER BY 1`,
    listStock(),
    prisma.stockMovement.findMany({
      where: { type: { notIn: ["SALE_OUT", "SALE_VOID_IN"] } },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { product: { include: { baseUnit: true } }, createdBy: true },
    }),
  ]);

  const productNames = await prisma.product.findMany({
    where: { id: { in: topGroups.map((g) => g.productId) } },
  });
  const nameById = new Map(productNames.map((p) => [p.id, p.name]));

  const toRows = (rows: RawRow[]): SeriesRow[] =>
    rows.map((r) => ({ key: r.period, total: Number(r.total), count: Number(r.count) }));

  const revenue = salesAgg._sum.totalAmount ?? 0;
  const cost = itemsAgg._sum.costTotal ?? 0;

  return {
    revenue,
    transactionCount: salesAgg._count._all,
    voidedCount,
    grossProfit: revenue - cost,
    topProducts: topGroups.map((g) => ({
      productId: g.productId,
      name: nameById.get(g.productId) ?? "-",
      quantity: g._sum.quantity ?? 0,
      revenue: g._sum.lineTotal ?? 0,
    })),
    // Peringatan hanya untuk barang yang punya stok minimum.
    lowStock: stock.filter((s) => s.minStock > 0 && stockStatus(s.quantity, s.minStock) !== "AVAILABLE"),
    activity: activity.map((m) => ({
      id: m.id,
      createdAt: m.createdAt,
      type: m.type,
      productName: m.product.name,
      unitName: m.product.baseUnit.name,
      quantity: Number(m.quantity),
      userName: m.createdBy.name,
    })),
    daily: buildDailySeries(toRows(dailyRaw), today, 30),
    monthly: buildMonthlySeries(toRows(monthlyRaw), thisMonth, 12),
  };
}