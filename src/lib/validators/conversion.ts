import { z } from "zod";

export const conversionSchema = z.object({
  unitId: z.string().min(1, "Pilih satuan beli"),
  factor: z.coerce
    .number("Masukkan angka, contoh: 20 atau 0.5")
    .positive("Isi harus lebih dari 0")
    .max(1_000_000, "Angka terlalu besar"),
});