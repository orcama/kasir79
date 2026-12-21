import { z } from "zod";

const itemSchema = z.object({
  ingredientId: z.string().min(1, "Pilih bahan di setiap baris"),
  unitId: z.string().min(1, "Pilih satuan di setiap baris"),
  quantity: z.coerce
    .number("Jumlah harus berupa angka (pakai titik untuk desimal)")
    .positive("Jumlah harus lebih dari 0")
    .max(1_000_000, "Jumlah terlalu besar"),
});

export const recipeSchema = z.object({
  productId: z.string().min(1, "Produk tidak valid"),
  note: z
    .string()
    .trim()
    .max(300, "Catatan terlalu panjang")
    .optional()
    .transform((v) => v || undefined),
  items: z.array(itemSchema).min(1, "Resep minimal punya satu bahan").max(50, "Terlalu banyak bahan"),
});

export type RecipeInput = z.infer<typeof recipeSchema>;