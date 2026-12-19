import { z } from "zod";

const itemSchema = z.object({
  productId: z.string().min(1, "Data barang tidak valid"),
  expectedQty: z.coerce.number("Data stok sistem tidak valid"),
  actualQty: z.coerce
    .number("Stok aktual harus berupa angka (pakai titik untuk desimal)")
    .min(0, "Stok aktual tidak boleh negatif")
    .max(1_000_000, "Stok aktual terlalu besar"),
  reason: z
    .string()
    .trim()
    .max(200, "Alasan terlalu panjang")
    .optional()
    .transform((v) => v || undefined),
});

export const opnameSchema = z.object({
  idempotencyKey: z.string().min(8, "Muat ulang halaman lalu coba lagi"),
  note: z
    .string()
    .trim()
    .max(300, "Catatan terlalu panjang")
    .optional()
    .transform((v) => v || undefined),
  items: z.array(itemSchema).min(1, "Isi stok aktual untuk minimal satu barang").max(500, "Terlalu banyak barang"),
});

export type OpnameInput = z.infer<typeof opnameSchema>;