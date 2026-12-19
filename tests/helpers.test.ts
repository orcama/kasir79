import { describe, expect, it } from "vitest";
import { formatRupiah, parseRupiah } from "../src/lib/money";
import {
  ConversionError,
  conversionPreview,
  roundQuantity,
  toBaseQuantity,
} from "../src/lib/units";
import { stockStatus } from "../src/lib/labels";

describe("money", () => {
  it("memformat Rupiah dengan titik", () => {
    expect(formatRupiah(12500)).toBe("Rp 12.500");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(1234567)).toBe("Rp 1.234.567");
    expect(formatRupiah(-5000)).toBe("-Rp 5.000");
  });

  it("mem-parse input pengguna", () => {
    expect(parseRupiah("Rp 12.500")).toBe(12500);
    expect(parseRupiah("12500")).toBe(12500);
    expect(parseRupiah("abc")).toBeNull();
    expect(parseRupiah("12,5")).toBeNull();
  });
});

describe("konversi satuan", () => {
  const rules = [
    { unitId: "dus", factor: 20 },
    { unitId: "sak", factor: "25" },
  ];

  it("2 dus kentang = 40 kg", () => {
    expect(toBaseQuantity(2, "dus", "kg", rules).toString()).toBe("40");
  });

  it("satuan dasar tidak perlu aturan", () => {
    expect(toBaseQuantity("1.5", "kg", "kg", []).toString()).toBe("1.5");
  });

  it("menolak satuan tanpa aturan konversi", () => {
    expect(() => toBaseQuantity(1, "jeriken", "kg", rules)).toThrow(ConversionError);
  });

  it("menolak jumlah nol atau negatif", () => {
    expect(() => toBaseQuantity(0, "dus", "kg", rules)).toThrow(ConversionError);
    expect(() => toBaseQuantity(-1, "dus", "kg", rules)).toThrow(ConversionError);
  });

  it("menolak faktor tidak valid", () => {
    expect(() => toBaseQuantity(1, "dus", "kg", [{ unitId: "dus", factor: 0 }])).toThrow(
      ConversionError,
    );
  });

  it("membulatkan ke 3 desimal", () => {
    expect(roundQuantity("1.23456").toString()).toBe("1.235");
    expect(roundQuantity("0.0004").toString()).toBe("0");
  });

  it("membuat pratinjau", () => {
    expect(conversionPreview(2, "Dus", 40, "Kg")).toBe("2 Dus = 40 Kg");
  });
});

describe("status stok", () => {
  it("menentukan status", () => {
    expect(stockStatus(0, 5)).toBe("OUT");
    expect(stockStatus(3, 5)).toBe("LOW");
    expect(stockStatus(5, 5)).toBe("LOW");
    expect(stockStatus(10, 5)).toBe("AVAILABLE");
  });
});
