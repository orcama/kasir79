import type { ExpenseCategoryName } from "@/lib/expenses";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "./product-service";

type Scalar = string | number | boolean | null;

const hasCode = (e: unknown, code: string) =>
  typeof e === "object" && e !== null && "code" in e && e.code === code;

/** "2026-12-22" menjadi tanggal kalender (tengah malam UTC), cocok dengan kolom DATE. */
const dayDate = (day: string) => new Date(`${day}T00:00:00Z`);
const dayString = (d: Date) => d.toISOString().slice(0, 10);

function diff<T extends Record<string, Scalar>>(before: T, next: T) {
  return Object.fromEntries(
    Object.keys(next)
      .filter((k) => before[k] !== next[k])
      .map((k) => [k, { from: before[k], to: next[k] }]),
  );
}

export type ExpenseInput = {
  idempotencyKey: string;
  date: string;
  category: ExpenseCategoryName;
  description: string;
  amount: number;
  note: string | null;
};

export type ExpenseUpdateInput = Omit<ExpenseInput, "idempotencyKey"> & { id: string };

export async function createExpense(input: ExpenseInput, userId: string) {
  const existing = await prisma.operatingExpense.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return existing;

  try {
    return await prisma.$transaction(async (tx) => {
      const expense = await tx.operatingExpense.create({
        data: {
          date: dayDate(input.date),
          category: input.category,
          description: input.description,
          amount: input.amount,
          note: input.note,
          idempotencyKey: input.idempotencyKey,
          createdById: userId,
        },
      });
      await tx.auditLog.create({
        data: {
          userId,
          action: "EXPENSE_CREATE",
          entity: "OperatingExpense",
          entityId: expense.id,
          detail: { category: input.category, amount: input.amount, description: input.description },
        },
      });
      return expense;
    });
  } catch (error) {
    // Klik ganda yang lolos bersamaan: kembalikan catatan yang sudah terbuat.
    if (hasCode(error, "P2002")) {
      const again = await prisma.operatingExpense.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (again) return again;
    }
    throw error;
  }
}

export async function updateExpense(input: ExpenseUpdateInput, userId: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.operatingExpense.findUnique({ where: { id: input.id } });
    if (!before) throw new ServiceError("Catatan biaya tidak ditemukan.");
    if (before.voidedAt) throw new ServiceError("Biaya yang sudah dibatalkan tidak bisa diubah.");

    const changes = diff(
      {
        date: dayString(before.date),
        category: before.category as string,
        description: before.description,
        amount: before.amount,
        note: before.note,
      },
      {
        date: input.date,
        category: input.category as string,
        description: input.description,
        amount: input.amount,
        note: input.note,
      },
    );
    if (Object.keys(changes).length === 0) return before;

    // Penjaga atomik: gagal jika biaya itu dibatalkan di saat yang sama.
    const result = await tx.operatingExpense.updateMany({
      where: { id: input.id, voidedAt: null },
      data: {
        date: dayDate(input.date),
        category: input.category,
        description: input.description,
        amount: input.amount,
        note: input.note,
      },
    });
    if (result.count === 0) throw new ServiceError("Biaya ini baru saja dibatalkan, jadi tidak bisa diubah.");

    await tx.auditLog.create({
      data: {
        userId,
        action: "EXPENSE_UPDATE",
        entity: "OperatingExpense",
        entityId: input.id,
        detail: { description: before.description, changes },
      },
    });
    return tx.operatingExpense.findUniqueOrThrow({ where: { id: input.id } });
  });
}

export async function voidExpense(id: string, reason: string, userId: string) {
  const cleaned = reason.trim();
  if (cleaned.length < 3) throw new ServiceError("Alasan pembatalan wajib diisi (minimal 3 huruf).");

  return prisma.$transaction(async (tx) => {
    const result = await tx.operatingExpense.updateMany({
      where: { id, voidedAt: null },
      data: { voidedAt: new Date(), voidReason: cleaned, voidedById: userId },
    });
    if (result.count === 0) {
      const exists = await tx.operatingExpense.findUnique({ where: { id } });
      throw new ServiceError(exists ? "Biaya ini sudah dibatalkan." : "Catatan biaya tidak ditemukan.");
    }

    const expense = await tx.operatingExpense.findUniqueOrThrow({ where: { id } });
    await tx.auditLog.create({
      data: {
        userId,
        action: "EXPENSE_VOID",
        entity: "OperatingExpense",
        entityId: id,
        detail: { description: expense.description, amount: expense.amount, reason: cleaned },
      },
    });
    return expense;
  });
}

export async function listExpenses(from: string, to: string) {
  const rows = await prisma.operatingExpense.findMany({
    where: { date: { gte: dayDate(from), lte: dayDate(to) } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 500,
    include: { createdBy: true },
  });
  return rows.map((e) => ({
    id: e.id,
    date: dayString(e.date),
    category: e.category as ExpenseCategoryName,
    description: e.description,
    amount: e.amount,
    note: e.note,
    voided: e.voidedAt !== null,
    voidReason: e.voidReason,
    createdByName: e.createdBy.name,
  }));
}

/** Total biaya yang masih berlaku (tidak dibatalkan) dalam rentang tanggal, per jenis. */
export async function getExpenseTotals(from: string, to: string) {
  const groups = await prisma.operatingExpense.groupBy({
    by: ["category"],
    where: { voidedAt: null, date: { gte: dayDate(from), lte: dayDate(to) } },
    _sum: { amount: true },
    _count: { _all: true },
  });
  const byCategory = groups
    .map((g) => ({
      category: g.category as ExpenseCategoryName,
      total: g._sum.amount ?? 0,
      count: g._count._all,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    total: byCategory.reduce((sum, c) => sum + c.total, 0),
    count: byCategory.reduce((sum, c) => sum + c.count, 0),
    byCategory,
  };
}