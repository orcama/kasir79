import { describe, expect, it } from "vitest";
import { formatItemName } from "@/lib/temperature";

describe("formatItemName", () => {
  it("menambahkan pilihan di belakang nama", () => {
    expect(formatItemName("Teh Manis", "HOT")).toBe("Teh Manis (Hangat)");
    expect(formatItemName("Teh Manis", "COLD")).toBe("Teh Manis (Dingin)");
  });

  it("tanpa pilihan, nama tidak berubah", () => {
    expect(formatItemName("Kentang Goreng", null)).toBe("Kentang Goreng");
    expect(formatItemName("Kentang Goreng", undefined)).toBe("Kentang Goreng");
  });
});