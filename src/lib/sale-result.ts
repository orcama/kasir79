export type SaleResult =
  | { ok: true; saleId: string; receiptNo: string; total: number; change: number }
  | { ok: false; message: string };