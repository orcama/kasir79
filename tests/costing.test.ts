import { describe, expect, it } from "vitest";
import { costPerBaseUnit, lineTotal, movingAverage } from "../src/lib/costing";

describe("costing", () => {
  it("menghitung total baris dan membulatkan", () => {
    expect(lineTotal(2, 150000)).toBe(300000);
    expect(lineTotal("1.5", 10001)).toBe(15002);
  });

  it("menghitung biaya per satuan dasar", () => {
    expect(costPerBaseUnit(300000, 40).toString()).toBe("7500");
    expect(costPerBaseUnit(100, 3).toString()).toBe("33.333333");
    expect(() => costPerBaseUnit(100, 0)).toThrow();
  });

  it("rata-rata bergerak", () => {
    expect(movingAverage(10, 7000, 40, 7500).toString()).toBe("7400");
    expect(movingAverage(1, 10, 2, "10.1").toString()).toBe("10.066667");
  });

  it("stok lama nol atau negatif memakai biaya masuk", () => {
    expect(movingAverage(0, 9999, 5, 100).toString()).toBe("100");
    expect(movingAverage(-3, 9999, 5, 100).toString()).toBe("100");
  });
});