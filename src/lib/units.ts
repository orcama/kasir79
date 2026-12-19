import Decimal from "decimal.js";

export class ConversionError extends Error {}

export type ConversionRule = { unitId: string; factor: Decimal.Value };

/**
 * Ubah jumlah dalam satuan beli ke satuan dasar.
 * Ditolak jika tidak ada aturan konversi yang valid; tidak pernah menebak.
 */
export function toBaseQuantity(
  quantity: Decimal.Value,
  unitId: string,
  baseUnitId: string,
  rules: ConversionRule[],
): Decimal {
  const qty = new Decimal(quantity);
  if (!qty.isFinite() || qty.lte(0)) {
    throw new ConversionError("Jumlah harus lebih dari 0.");
  }
  if (unitId === baseUnitId) return qty;

  const rule = rules.find((r) => r.unitId === unitId);
  if (!rule) {
    throw new ConversionError("Satuan ini belum punya aturan konversi untuk barang tersebut.");
  }
  const factor = new Decimal(rule.factor);
  if (!factor.isFinite() || factor.lte(0)) {
    throw new ConversionError("Aturan konversi tidak valid.");
  }
  return qty.mul(factor);
}

/** Pembulatan ke 3 desimal sesuai kolom stok Decimal(14,3). */
export function roundQuantity(value: Decimal.Value): Decimal {
  return new Decimal(value).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
}

/** Teks pratinjau, contoh: "2 Dus = 40 Kg". */
export function conversionPreview(
  quantity: Decimal.Value,
  unitName: string,
  baseQuantity: Decimal.Value,
  baseUnitName: string,
): string {
  return `${new Decimal(quantity).toString()} ${unitName} = ${roundQuantity(baseQuantity).toString()} ${baseUnitName}`;
}
