import { z } from "zod";

export const productionSchema = z.object({
  inputProductId: z.string().min(1, "Pilih bahan yang diolah"),
  outputProductId: z.string().min(1, "Pilih hasil olahan"),
  inputQty: z.coerce
    .number("Jumlah bahan harus berupa angka (pakai titik untuk desimal)")
    .positive("Jumlah bahan harus lebih dari 0")
    .max(1_000_000, "Jumlah bahan terlalu besar"),
  outputQty: z.coerce
    .number("Jumlah hasil harus berupa angka (pakai titik untuk desimal)")
    .positive("Jumlah hasil harus lebih dari 0")
    .max(1_000_000, "Jumlah hasil terlalu besar"),
  note: z
    .string()
    .trim()
    .max(300, "Catatan terlalu panjang")
    .optional()
    .transform((v) => v || undefined),
  idempotencyKey: z.string().min(8, "Muat ulang halaman lalu coba lagi"),
});

export type ProductionInput = z.infer<typeof productionSchema>;