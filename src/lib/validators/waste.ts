import { z } from "zod";

export const wasteSchema = z.object({
  productId: z.string().min(1, "Pilih barang"),
  quantity: z.coerce
    .number("Jumlah harus berupa angka (pakai titik untuk desimal)")
    .positive("Jumlah harus lebih dari 0")
    .max(1_000_000, "Jumlah terlalu besar"),
  reason: z.string().trim().min(3, "Alasan wajib diisi (minimal 3 huruf)").max(200, "Alasan terlalu panjang"),
});

export type WasteInput = z.infer<typeof wasteSchema>;