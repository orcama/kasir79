import { z } from "zod";

const itemSchema = z.object({
  productId: z.string().min(1, "Pilih barang di setiap baris"),
  unitId: z.string().min(1, "Pilih satuan beli di setiap baris"),
  quantity: z.coerce
    .number("Jumlah harus berupa angka (pakai titik untuk desimal)")
    .positive("Jumlah harus lebih dari 0")
    .max(1_000_000, "Jumlah terlalu besar"),
  unitPrice: z.coerce
    .number("Harga harus berupa angka tanpa titik atau koma")
    .int("Harga harus bilangan bulat")
    .min(0, "Harga tidak boleh negatif"),
});

export const purchaseSchema = z.object({
  supplierName: z.string().trim().min(1, "Nama supplier wajib diisi").max(100, "Nama supplier terlalu panjang"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid")
    .transform((s) => new Date(`${s}T00:00:00+07:00`))
    .refine((d) => !Number.isNaN(d.getTime()), "Tanggal tidak valid"),
  note: z
    .string()
    .trim()
    .max(300, "Catatan terlalu panjang")
    .optional()
    .transform((v) => v || undefined),
  idempotencyKey: z.string().min(8, "Muat ulang halaman lalu coba lagi"),
  items: z.array(itemSchema).min(1, "Tambahkan minimal satu barang").max(100, "Terlalu banyak baris"),
});

export type PurchaseInput = z.infer<typeof purchaseSchema>;