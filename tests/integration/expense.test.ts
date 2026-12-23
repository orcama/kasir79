import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { addDays, jakartaToday } from "@/lib/report";
import {
  createExpense,
  getExpenseTotals,
  updateExpense,
  voidExpense,
  type ExpenseInput,
} from "@/server/services/expense-service";
import { getFinanceReport } from "@/server/services/laporan-service";
import { ServiceError } from "@/server/services/product-service";
import { createSale } from "@/server/services/sale-service";
import { type Ctx, newKey, resetDb, seedBasics, seedSelling } from "./helpers";

let ctx: Ctx;
const today = () => jakartaToday();

const expense = (over: Partial<ExpenseInput> = {}) =>
  createExpense(
    {
      idempotencyKey: newKey(),
      date: today(),
      category: "RENT",
      description: "Sewa kios",
      amount: 1500000,
      note: null,
      ...over,
    },
    ctx.owner.id,
  );

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("biaya operasional", () => {
  it("mencatat biaya dan audit; kunci yang sama hanya membuat satu catatan", async () => {
    const key = newKey();
    const first = await expense({ idempotencyKey: key });
    const second = await expense({ idempotencyKey: key });

    expect(second.id).toBe(first.id);
    expect(await prisma.operatingExpense.count()).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: "EXPENSE_CREATE" } })).toBe(1);
  });

  it("mengubah biaya dan mencatat perubahannya", async () => {
    const e = await expense();

    await updateExpense(
      { id: e.id, date: today(), category: "SALARY", description: "Gaji kasir", amount: 2000000, note: null },
      ctx.owner.id,
    );

    const row = await prisma.operatingExpense.findUniqueOrThrow({ where: { id: e.id } });
    expect(row.category).toBe("SALARY");
    expect(row.amount).toBe(2000000);
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "EXPENSE_UPDATE", entityId: e.id } });
    expect(JSON.stringify(audit.detail)).toContain("amount");
  });

  it("pembatalan butuh alasan, hanya berlaku sekali, dan menutup perubahan", async () => {
    const e = await expense();

    await expect(voidExpense(e.id, "ab", ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
    await voidExpense(e.id, "Salah catat", ctx.owner.id);
    await expect(voidExpense(e.id, "Salah catat lagi", ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
    await expect(
      updateExpense(
        { id: e.id, date: today(), category: "RENT", description: "Ubah", amount: 1, note: null },
        ctx.owner.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);

    expect(await prisma.auditLog.count({ where: { action: "EXPENSE_VOID", entityId: e.id } })).toBe(1);
  });

  it("total per jenis memakai rentang tanggal dan mengabaikan biaya yang dibatalkan", async () => {
    await expense({ category: "RENT", amount: 1500000 });
    await expense({ category: "SALARY", amount: 2000000 });
    await expense({ category: "OTHER", amount: 500000, date: addDays(today(), -1) });
    const voided = await expense({ category: "UTILITIES", amount: 300000 });
    await voidExpense(voided.id, "Salah catat", ctx.owner.id);

    const todayOnly = await getExpenseTotals(today(), today());
    expect(todayOnly.total).toBe(3500000);
    expect(todayOnly.count).toBe(2);
    expect(todayOnly.byCategory.map((c) => [c.category, c.total])).toEqual([
      ["SALARY", 2000000],
      ["RENT", 1500000],
    ]);

    const withYesterday = await getExpenseTotals(addDays(today(), -1), today());
    expect(withYesterday.total).toBe(4000000);
  });

  it("laporan keuangan menghitung laba bersih = laba kotor dikurangi biaya", async () => {
    const sell = await seedSelling(ctx);
    await createSale(
      {
        idempotencyKey: newKey(),
        items: [{ productId: ctx.fries.id, quantity: 2 }],
        paymentMethod: "CASH",
        amountReceived: 30000,
        paymentNote: undefined,
      },
      sell.cashier.id,
    );
    await expense({ amount: 10000 });
    await expense({ amount: 99999, date: addDays(today(), -5) }); // di luar rentang

    const r = await getFinanceReport(today(), today());
    expect(r.grossProfit).toBe(23375);
    expect(r.operatingExpenses).toBe(10000);
    expect(r.expenseCount).toBe(1);
    expect(r.netProfit).toBe(13375);
    expect(r.netMarginPct).toBe(44.6);
    expect(r.expensesByCategory).toEqual([{ category: "RENT", total: 10000, count: 1 }]);
  });
});