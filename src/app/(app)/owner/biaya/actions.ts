"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createExpenseSchema,
  updateExpenseSchema,
  voidExpenseSchema,
  type ExpenseFormState,
} from "@/lib/validators/expense";
import { requireRole } from "@/server/auth/guard";
import { createExpense, updateExpense, voidExpense } from "@/server/services/expense-service";
import { ServiceError } from "@/server/services/product-service";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "");
const INVALID = "Periksa isian yang bertanda merah.";

async function run(work: () => Promise<string>): Promise<ExpenseFormState> {
  try {
    const message = await work();
    revalidatePath("/owner/biaya");
    return { ok: true, message };
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }
}

export async function createExpenseAction(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const user = await requireRole("OWNER");
  const parsed = createExpenseSchema.safeParse({
    idempotencyKey: text(formData, "idempotencyKey"),
    date: text(formData, "date"),
    category: text(formData, "category"),
    description: text(formData, "description"),
    amount: text(formData, "amount"),
    note: text(formData, "note"),
  });
  if (!parsed.success) {
    return { ok: false, message: INVALID, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  return run(async () => {
    await createExpense(parsed.data, user.id);
    return "Biaya dicatat.";
  });
}

export async function updateExpenseAction(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const user = await requireRole("OWNER");
  const parsed = updateExpenseSchema.safeParse({
    id: text(formData, "id"),
    date: text(formData, "date"),
    category: text(formData, "category"),
    description: text(formData, "description"),
    amount: text(formData, "amount"),
    note: text(formData, "note"),
  });
  if (!parsed.success) {
    return { ok: false, message: INVALID, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  return run(async () => {
    await updateExpense(parsed.data, user.id);
    return "Perubahan disimpan.";
  });
}

export async function voidExpenseAction(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const user = await requireRole("OWNER");
  const parsed = voidExpenseSchema.safeParse({ id: text(formData, "id"), reason: text(formData, "reason") });
  if (!parsed.success) {
    return { ok: false, message: INVALID, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  return run(async () => {
    await voidExpense(parsed.data.id, parsed.data.reason, user.id);
    return "Biaya dibatalkan.";
  });
}