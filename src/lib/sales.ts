export type PaymentMethodName = "CASH" | "TRANSFER" | "QRIS" | "OTHER";

export class PaymentError extends Error {}

/**
 * Hitung uang diterima dan kembalian.
 * Tunai wajib cukup; metode lain dicatat manual dan dianggap pas sesuai total.
 */
export function settlePayment(
  total: number,
  method: PaymentMethodName,
  received?: number,
): { amountReceived: number; change: number } {
  if (!Number.isInteger(total) || total <= 0) {
    throw new PaymentError("Total pembayaran tidak valid.");
  }
  if (method !== "CASH") return { amountReceived: total, change: 0 };

  if (received === undefined || !Number.isInteger(received)) {
    throw new PaymentError("Isi uang yang diterima dengan angka bulat.");
  }
  if (received < total) {
    throw new PaymentError("Uang yang diterima kurang dari total.");
  }
  return { amountReceived: received, change: received - total };
}

/** Kunci tanggal WIB untuk nomor struk, contoh: "20261221". */
export function jakartaDateKey(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(date).replaceAll("-", "");
}

export function formatReceiptNo(dateKey: string, sequence: number): string {
  return `INV-${dateKey}-${String(sequence).padStart(4, "0")}`;
}