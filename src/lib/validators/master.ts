import { z } from "zod";

/** Hasil aksi formulir data master. fieldErrors berisi pesan per kolom. */
export type MasterFormState = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[] | undefined>;
} | null;

const name = (what: string) =>
  z.string().trim().min(1, `Nama ${what} wajib diisi.`).max(100, `Nama ${what} maksimal 100 huruf.`);

const id = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined));

export const supplierSchema = z.object({
  id,
  name: name("pemasok"),
  phone: z
    .string()
    .trim()
    .max(30, "Nomor telepon maksimal 30 karakter.")
    .regex(/^[0-9+\-\s()]*$/, "Nomor telepon hanya boleh angka, spasi, +, -, dan tanda kurung.")
    .optional()
    .transform((v) => (v ? v : null)),
  isActive: z.boolean(),
});

export const unitSchema = z.object({
  id,
  name: name("satuan"),
  symbol: z.string().trim().min(1, "Simbol wajib diisi.").max(10, "Simbol maksimal 10 karakter."),
});

export const categorySchema = z.object({ id, name: name("kategori") });

export const deleteSchema = z.object({ id: z.string().min(1) });