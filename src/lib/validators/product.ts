import { z } from "zod";

export const productKinds = [
  "RAW_MATERIAL",
  "SEMI_FINISHED",
  "SUPPORTING",
  "PACKAGING",
  "FINISHED_GOOD",
] as const;

export type ProductKindName = (typeof productKinds)[number];

const optionalRupiah = z.preprocess(
  (v) => (v === "" || v == null ? undefined : v),
  z.coerce
    .number("Masukkan angka tanpa titik atau koma")
    .int("Harga harus bilangan bulat")
    .min(0, "Harga tidak boleh negatif")
    .optional(),
);

export const productSchema = z.object({
  name: z.string().trim().min(1, "Nama barang wajib diisi").max(100, "Nama terlalu panjang"),
  sku: z
    .string()
    .trim()
    .min(1, "Kode barang wajib diisi")
    .max(40, "Kode terlalu panjang")
    .transform((s) => s.toUpperCase()),
  kind: z.enum(productKinds, "Pilih jenis barang"),
  categoryId: z.string().optional().transform((v) => (v ? v : null)),
  baseUnitId: z.string().min(1, "Pilih satuan dasar"),
  purchasePrice: z.coerce
    .number("Masukkan angka tanpa titik atau koma")
    .int("Harga harus bilangan bulat")
    .min(0, "Harga tidak boleh negatif"),
  sellingPrice: optionalRupiah,
  minStock: z.coerce
    .number("Masukkan angka")
    .min(0, "Stok minimum tidak boleh negatif"),
  // Kotak centang HTML: ada nilainya ("on") jika dicentang, tidak terkirim jika tidak.
  offersTemperature: z
    .string()
    .transform((v) => v === "on" || v === "true")
    .optional(),
});

export type ProductInput = z.infer<typeof productSchema>;