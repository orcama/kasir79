import { z } from "zod";

export const saleSchema = z.object({
  idempotencyKey: z.string().min(8, "Muat ulang halaman lalu coba lagi"),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, "Produk tidak valid"),
        quantity: z.number("Jumlah tidak valid").int("Jumlah harus bilangan bulat").min(1).max(999),
        temperature: z.enum(["HOT", "COLD"], "Pilihan tidak valid").optional(),
      }),
    )
    .min(1, "Keranjang masih kosong")
    .max(100, "Terlalu banyak produk dalam satu pesanan"),
  paymentMethod: z.enum(["CASH", "TRANSFER", "QRIS", "OTHER"], "Pilih metode pembayaran"),
  amountReceived: z.number().int().min(0).max(2_000_000_000).optional(),
  paymentNote: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => v || undefined),
});