/**
 * Barang yang stoknya nyata: semua kecuali produk jadi beresep.
 * Produk jadi beresep dijual dari bahannya; produk jadi tanpa resep dijual dari stoknya sendiri.
 */
export const STOCKED_PRODUCTS = {
  OR: [
    { kind: { not: "FINISHED_GOOD" as const } },
    {
      kind: "FINISHED_GOOD" as const,
      NOT: { recipe: { is: { items: { some: {} } } } },
    },
  ],
};