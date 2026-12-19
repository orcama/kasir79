import Decimal from "decimal.js";

/** Total harga satu baris pembelian, dibulatkan ke Rupiah bulat. */
export function lineTotal(quantity: Decimal.Value, unitPrice: Decimal.Value): number {
  return new Decimal(quantity).mul(unitPrice).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

/** Biaya per satuan dasar (6 desimal). */
export function costPerBaseUnit(totalPrice: Decimal.Value, baseQuantity: Decimal.Value): Decimal {
  const qty = new Decimal(baseQuantity);
  if (qty.lte(0)) throw new Error("Jumlah satuan dasar harus lebih dari 0.");
  return new Decimal(totalPrice).div(qty).toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
}

/** HPP rata-rata bergerak: (nilai stok lama + nilai masuk) / stok baru. */
export function movingAverage(
  oldQty: Decimal.Value,
  oldAvg: Decimal.Value,
  inQty: Decimal.Value,
  inUnitCost: Decimal.Value,
): Decimal {
  const oldQ = new Decimal(oldQty);
  const inQ = new Decimal(inQty);
  const inCost = new Decimal(inUnitCost);
  if (oldQ.lte(0)) return inCost.toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
  const total = oldQ.plus(inQ);
  return oldQ
    .mul(oldAvg)
    .plus(inQ.mul(inCost))
    .div(total)
    .toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
}