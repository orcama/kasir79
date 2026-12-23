import { z } from "zod";
import { EXPENSE_CATEGORIES } from "@/lib/expenses";
import { isValidDay } from "@/lib/report";

/** Hasil aksi formulir biaya. fieldErrors berisi pesan per kolom. */
export type ExpenseFormState = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[] | undefined>;
} | null;

const date = z.string().refine((v) => isValidDay(v), "Tanggal tidak valid.");

const category = z.enum(EXPENSE_CATEGORIES, "Pilih jenis biaya.");

const description = z
  .string()
  .trim()
  .min(1, "Keterangan wajib diisi.")
  .max(200, "Keterangan maksimal 200 huruf.");

// Titik dan spasi dianggap pemisah ribuan: "1.500.000" menjadi 1500000.
const amount = z.preprocess(
  (v) => (typeof v === "string" ? v.replace(/[.\s]/g, "") : v),
  z.coerce
    .number("Masukkan angka tanpa koma atau huruf.")
    .int("Jumlah harus bilangan bulat.")
    .min(1, "Jumlah harus lebih dari 0.")
    .max(1_000_000_000, "Jumlah terlalu besar."),
);

const note = z
  .string()
  .trim()
  .max(300, "Catatan maksimal 300 huruf.")
  .optional()
  .transform((v) => (v ? v : null));

export const createExpenseSchema = z.object({
  idempotencyKey: z.string().min(8, "Formulir kedaluwarsa. Muat ulang halaman."),
  date,
  category,
  description,
  amount,
  note,
});

export const updateExpenseSchema = z.object({
  id: z.string().min(1),
  date,
  category,
  description,
  amount,
  note,
});

export const voidExpenseSchema = z.object({
  id: z.string().min(1),
  reason: z.string().trim().min(3, "Alasan wajib diisi (minimal 3 huruf).").max(200, "Alasan maksimal 200 huruf."),
});