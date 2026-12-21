/** Kamus istilah UI. Semua teks yang tampil ke pengguna mengambil dari sini. */
export const LABELS = {
  inventory: "Persediaan",
  stockMovement: "Riwayat Stok",
  recipe: "Resep",
  productionBatch: "Proses Pengolahan",
  unitConversion: "Konversi Satuan",
  stockOpname: "Cek Stok",
  waste: "Bahan Terbuang",
  purchase: "Pembelian",
  voidSale: "Batalkan Transaksi",
} as const;

export const ROLE_LABELS = {
  OWNER: "Pemilik",
  ADMIN_GUDANG: "Admin Gudang",
  KASIR: "Kasir",
} as const;

export const ROLE_HOME = {
  OWNER: "/owner",
  ADMIN_GUDANG: "/gudang",
  KASIR: "/kasir",
} as const;

export const KIND_LABELS = {
  RAW_MATERIAL: "Bahan baku",
  SEMI_FINISHED: "Bahan setengah jadi",
  SUPPORTING: "Bahan pendukung",
  PACKAGING: "Kemasan",
  FINISHED_GOOD: "Produk jadi",
} as const;

export const MOVEMENT_LABELS = {
  PURCHASE_IN: "Pembelian",
  PRODUCTION_OUT: "Bahan dipakai pengolahan",
  PRODUCTION_IN: "Hasil pengolahan",
  PRODUCTION_WASTE: "Susut pengolahan",
  SALE_OUT: "Penjualan",
  SALE_VOID_IN: "Pembatalan penjualan",
  WASTE: "Bahan terbuang",
  ADJUSTMENT: "Penyesuaian cek stok",
} as const;

export type StockStatus = "AVAILABLE" | "LOW" | "OUT";

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  AVAILABLE: "Tersedia",
  LOW: "Stok menipis",
  OUT: "Habis",
};

export function stockStatus(quantity: number, minStock: number): StockStatus {
  if (quantity <= 0) return "OUT";
  if (quantity <= minStock) return "LOW";
  return "AVAILABLE";
}

export const PAYMENT_LABELS = {
  CASH: "Tunai",
  TRANSFER: "Transfer bank",
  QRIS: "QRIS",
  OTHER: "Lainnya",
} as const;

export const SALE_STATUS_LABELS = {
  COMPLETED: "Selesai",
  VOIDED: "Dibatalkan",
} as const;