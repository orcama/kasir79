import Decimal from "decimal.js";

export type RecipeLine = {
  /** Kebutuhan per 1 porsi, dalam satuan dasar bahan. */
  baseQuantity: Decimal.Value;
  /** Stok bahan saat ini, dalam satuan dasar. */
  stock: Decimal.Value;
  /** HPP rata-rata per satuan dasar. */
  avgCost: Decimal.Value;
};

/**
 * Hitung perkiraan HPP per porsi (Rupiah bulat) dan jumlah porsi maksimal
 * yang bisa dibuat dari stok saat ini.
 */
export function computeRecipeStats(lines: RecipeLine[]): { costPerServing: number; maxServings: number } {
  if (lines.length === 0) return { costPerServing: 0, maxServings: 0 };

  let cost = new Decimal(0);
  let max: number | null = null;

  for (const line of lines) {
    const need = new Decimal(line.baseQuantity);
    if (need.lte(0)) throw new Error("Kebutuhan bahan harus lebih dari 0.");

    cost = cost.plus(need.mul(line.avgCost));

    const available = Decimal.max(new Decimal(line.stock), 0);
    const possible = available.div(need).floor().toNumber();
    max = max === null ? possible : Math.min(max, possible);
  }

  return {
    costPerServing: cost.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber(),
    maxServings: max ?? 0,
  };
}