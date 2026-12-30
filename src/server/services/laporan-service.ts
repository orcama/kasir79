import { stockStatus } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  buildDailySeries,
  dayStart,
  daysBetween,
  groupSeries,
  type Period,
  type SeriesRow,
} from "@/lib/report";
import { listStock } from "./stock-service";
import { getExpenseTotals } from "./expense-service";

type RawRow = { period: string; total: number; count: number };

const num = (v: { toString(): string } | null | undefined) => Number(v?.toString() ?? "0");
const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

/** Rentang hari WIB [from, to] sebagai batas waktu UTC. */
const rangeOf = (from: string, to: string) => ({ gte: dayStart(from), lt: dayStart(addDays(to, 1)) });

export async function getSalesReport(from: string, to: string, per: Period) {
  const range = rangeOf(from, to);
  const completed = { status: "COMPLETED" as const, createdAt: range };

  const [agg, voided, cost, byMethod, topGroups, soldGroups, raw] = await Promise.all([
    prisma.sale.aggregate({ where: completed, _sum: { totalAmount: true }, _count: { _all: true } }),
    prisma.sale.aggregate({
      where: { status: "VOIDED", createdAt: range },
      _sum: { totalAmount: true },
      _count: { _all: true },
    }),
    prisma.saleItem.aggregate({ where: { sale: completed }, _sum: { costTotal: true } }),
    prisma.payment.groupBy({
      by: ["method"],
      where: { sale: completed },
      _sum: { amountDue: true },
      _count: { _all: true },
    }),
    prisma.saleItem.groupBy({
      by: ["productId"],
      where: { sale: completed },
      _sum: { quantity: true, lineTotal: true, costTotal: true },
      orderBy: { _sum: { lineTotal: "desc" } },
      take: 10,
    }),
    // Semua produk yang terjual, untuk pengelompokan per kategori.
    prisma.saleItem.groupBy({
      by: ["productId"],
      where: { sale: completed },
      _sum: { quantity: true, lineTotal: true },
    }),
    // createdAt disimpan UTC tanpa zona waktu: baca sebagai UTC dulu, baru ubah ke WIB.
    prisma.$queryRaw<RawRow[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS period,
             COALESCE(SUM("totalAmount"), 0)::float8 AS total,
             COUNT(*)::int AS count
      FROM sales
      WHERE status = 'COMPLETED'
        AND "createdAt" >= ${range.gte.toISOString()}::timestamp
        AND "createdAt" < ${range.lt.toISOString()}::timestamp
      GROUP BY 1 ORDER BY 1`,
  ]);

  const products = await prisma.product.findMany({
    where: { id: { in: soldGroups.map((g) => g.productId) } },
    include: { category: true },
  });
  const nameById = new Map(products.map((p) => [p.id, p.name]));
  const productById = new Map(products.map((p) => [p.id, p]));

  // Produk terlaris per kategori: urut jumlah porsi, lalu pendapatan, lalu nama.
  const UNCATEGORIZED = "Tanpa kategori";
  const byCategory = new Map<
    string,
    Array<{ productId: string; name: string; quantity: number; revenue: number }>
  >();
  for (const g of soldGroups) {
    const p = productById.get(g.productId);
    const key = p?.category?.name ?? UNCATEGORIZED;
    const list = byCategory.get(key) ?? [];
    list.push({
      productId: g.productId,
      name: p?.name ?? "-",
      quantity: g._sum.quantity ?? 0,
      revenue: g._sum.lineTotal ?? 0,
    });
    byCategory.set(key, list);
  }
  const topByCategory = [...byCategory]
    .map(([category, list]) => ({
      category,
      totalQuantity: list.reduce((sum, p) => sum + p.quantity, 0),
      products: [...list]
        .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue || a.name.localeCompare(b.name, "id"))
        .slice(0, 5),
    }))
    .sort((a, b) =>
      a.category === UNCATEGORIZED ? 1 : b.category === UNCATEGORIZED ? -1 : a.category.localeCompare(b.category, "id"),
    );

  const revenue = agg._sum.totalAmount ?? 0;
  const count = agg._count._all;
  const totalCost = cost._sum.costTotal ?? 0;
  const rows: SeriesRow[] = raw.map((r) => ({ key: r.period, total: Number(r.total), count: Number(r.count) }));

  return {
    revenue,
    count,
    average: count > 0 ? Math.round(revenue / count) : 0,
    cost: totalCost,
    grossProfit: revenue - totalCost,
    voidedCount: voided._count._all,
    voidedAmount: voided._sum.totalAmount ?? 0,
    byMethod: byMethod
      .map((m) => ({ method: m.method, count: m._count._all, total: m._sum.amountDue ?? 0 }))
      .sort((a, b) => b.total - a.total),
    topProducts: topGroups.map((g) => ({
      productId: g.productId,
      name: nameById.get(g.productId) ?? "-",
      quantity: g._sum.quantity ?? 0,
      revenue: g._sum.lineTotal ?? 0,
      profit: (g._sum.lineTotal ?? 0) - (g._sum.costTotal ?? 0),
    })),
    topByCategory,
    series: groupSeries(buildDailySeries(rows, to, daysBetween(from, to)), per),
  };
}

export async function getWarehouseReport(from: string, to: string) {
  const range = rangeOf(from, to);

  const [stock, byType, wasteGroups, purchases, purchaseAgg] = await Promise.all([
    listStock(),
    prisma.stockMovement.groupBy({ by: ["type"], where: { createdAt: range }, _count: { _all: true } }),
    prisma.stockMovement.groupBy({
      by: ["productId"],
      where: { type: "WASTE", createdAt: range },
      _sum: { quantity: true },
      _count: { _all: true },
    }),
    prisma.purchase.findMany({
      where: { date: range },
      orderBy: { date: "desc" },
      take: 20,
      include: { supplier: true, items: true },
    }),
    prisma.purchase.aggregate({ where: { date: range }, _sum: { totalCost: true }, _count: { _all: true } }),
  ]);

  const products = await prisma.product.findMany({
    where: { id: { in: wasteGroups.map((g) => g.productId) } },
    include: { baseUnit: true },
  });
  const productById = new Map(products.map((p) => [p.id, p]));

  const lowStock = stock
    .filter((s) => s.minStock > 0 && stockStatus(s.quantity, s.minStock) !== "AVAILABLE")
    .map((s) => ({
      id: s.id,
      name: s.name,
      quantity: s.quantity,
      minStock: s.minStock,
      unitName: s.unitName,
      status: stockStatus(s.quantity, s.minStock),
    }));

  return {
    itemCount: stock.length,
    lowStock,
    movementsByType: byType
      .map((t) => ({ type: t.type, count: t._count._all }))
      .sort((a, b) => b.count - a.count),
    waste: wasteGroups
      .map((g) => ({
        productId: g.productId,
        name: productById.get(g.productId)?.name ?? "-",
        unitName: productById.get(g.productId)?.baseUnit.name ?? "",
        quantity: Math.abs(num(g._sum.quantity)),
        count: g._count._all,
      }))
      .sort((a, b) => b.count - a.count),
    purchaseTotal: purchaseAgg._sum.totalCost ?? 0,
    purchaseCount: purchaseAgg._count._all,
    purchases: purchases.map((p) => ({
      id: p.id,
      date: p.date,
      supplierName: p.supplier.name,
      itemCount: p.items.length,
      totalCost: p.totalCost,
    })),
  };
}

export async function getProductionReport(from: string, to: string) {
  const range = rangeOf(from, to);

  const [agg, pairs, batches] = await Promise.all([
    prisma.productionBatch.aggregate({
      where: { createdAt: range },
      _sum: { inputCost: true },
      _count: { _all: true },
    }),
    prisma.productionBatch.groupBy({
      by: ["inputProductId", "outputProductId"],
      where: { createdAt: range },
      _sum: { inputQty: true, outputQty: true, wasteQty: true, inputCost: true },
      _count: { _all: true },
      orderBy: { _sum: { inputCost: "desc" } },
    }),
    prisma.productionBatch.findMany({
      where: { createdAt: range },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { inputProduct: { include: { baseUnit: true } }, outputProduct: true, createdBy: true },
    }),
  ]);

  const ids = [...new Set(pairs.flatMap((g) => [g.inputProductId, g.outputProductId]))];
  const products = await prisma.product.findMany({ where: { id: { in: ids } }, include: { baseUnit: true } });
  const productById = new Map(products.map((p) => [p.id, p]));

  return {
    batchCount: agg._count._all,
    totalCost: agg._sum.inputCost ?? 0,
    pairs: pairs.map((g) => {
      const inputQty = num(g._sum.inputQty);
      const wasteQty = num(g._sum.wasteQty);
      return {
        key: `${g.inputProductId}:${g.outputProductId}`,
        inputName: productById.get(g.inputProductId)?.name ?? "-",
        outputName: productById.get(g.outputProductId)?.name ?? "-",
        unitName: productById.get(g.inputProductId)?.baseUnit.name ?? "",
        batches: g._count._all,
        inputQty,
        outputQty: num(g._sum.outputQty),
        wasteQty,
        wastePct: percent(wasteQty, inputQty),
        inputCost: g._sum.inputCost ?? 0,
      };
    }),
    batches: batches.map((b) => ({
      id: b.id,
      createdAt: b.createdAt,
      inputName: b.inputProduct.name,
      outputName: b.outputProduct.name,
      unitName: b.inputProduct.baseUnit.name,
      inputQty: num(b.inputQty),
      outputQty: num(b.outputQty),
      wasteQty: num(b.wasteQty),
      inputCost: b.inputCost,
      userName: b.createdBy.name,
    })),
  };
}

export async function getFinanceReport(from: string, to: string) {
  const range = rangeOf(from, to);
  const completed = { status: "COMPLETED" as const, createdAt: range };

  const [sales, cost, voided, purchases, expenses] = await Promise.all([
    prisma.sale.aggregate({ where: completed, _sum: { totalAmount: true }, _count: { _all: true } }),
    prisma.saleItem.aggregate({ where: { sale: completed }, _sum: { costTotal: true } }),
    prisma.sale.aggregate({
      where: { status: "VOIDED", createdAt: range },
      _sum: { totalAmount: true },
      _count: { _all: true },
    }),
    prisma.purchase.aggregate({ where: { date: range }, _sum: { totalCost: true }, _count: { _all: true } }),
    getExpenseTotals(from, to),
  ]);

  const revenue = sales._sum.totalAmount ?? 0;
  const totalCost = cost._sum.costTotal ?? 0;
  const grossProfit = revenue - totalCost;
  const netProfit = grossProfit - expenses.total;

  return {
    revenue,
    transactionCount: sales._count._all,
    cost: totalCost,
    grossProfit,
    marginPct: percent(grossProfit, revenue),
    operatingExpenses: expenses.total,
    expenseCount: expenses.count,
    expensesByCategory: expenses.byCategory,
    netProfit,
    netMarginPct: percent(netProfit, revenue),
    purchases: purchases._sum.totalCost ?? 0,
    purchaseCount: purchases._count._all,
    voidedAmount: voided._sum.totalAmount ?? 0,
    voidedCount: voided._count._all,
  };
}