import { describe, expect, it } from "vitest";
import { computeRecipeStats } from "../src/lib/recipe";

describe("statistik resep", () => {
  const lines = [
    { baseQuantity: "0.15", stock: "8", avgCost: "18750" }, // kentang siap masak
    { baseQuantity: "0.005", stock: "1", avgCost: "40000" }, // bumbu
    { baseQuantity: "0.02", stock: "2", avgCost: "20000" }, // saus
    { baseQuantity: "1", stock: "40", avgCost: "500" }, // kemasan
  ];

  it("menghitung HPP per porsi dan membulatkan", () => {
    // 2812,5 + 200 + 400 + 500 = 3912,5 -> 3913
    expect(computeRecipeStats(lines).costPerServing).toBe(3913);
  });

  it("porsi maksimal ditentukan bahan yang paling sedikit", () => {
    // 53 (kentang), 200 (bumbu), 100 (saus), 40 (kemasan)
    expect(computeRecipeStats(lines).maxServings).toBe(40);
  });

  it("stok nol atau negatif berarti tidak bisa dibuat", () => {
    expect(computeRecipeStats([{ baseQuantity: 1, stock: 0, avgCost: 100 }]).maxServings).toBe(0);
    expect(computeRecipeStats([{ baseQuantity: 1, stock: -5, avgCost: 100 }]).maxServings).toBe(0);
  });

  it("resep kosong tidak punya biaya dan tidak bisa dibuat", () => {
    expect(computeRecipeStats([])).toEqual({ costPerServing: 0, maxServings: 0 });
  });

  it("menolak kebutuhan bahan nol", () => {
    expect(() => computeRecipeStats([{ baseQuantity: 0, stock: 1, avgCost: 1 }])).toThrow();
  });
});