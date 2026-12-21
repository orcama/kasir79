import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  buildDailySeries,
  buildMonthlySeries,
  dayStart,
  jakartaToday,
} from "../src/lib/report";

describe("tanggal WIB", () => {
  it("hari ini mengikuti WIB, bukan UTC", () => {
    expect(jakartaToday(new Date("2026-12-20T20:00:00Z"))).toBe("2026-12-21");
    expect(jakartaToday(new Date("2026-12-20T16:59:00Z"))).toBe("2026-12-20");
  });

  it("awal hari WIB adalah 17:00 UTC hari sebelumnya", () => {
    expect(dayStart("2026-12-21").toISOString()).toBe("2026-12-20T17:00:00.000Z");
  });

  it("menambah hari melewati batas bulan dan tahun", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("menambah bulan melewati batas tahun", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-12", -11)).toBe("2026-01");
  });
});

describe("deret grafik", () => {
  it("harian: berurutan, hari kosong bernilai 0", () => {
    const points = buildDailySeries([{ key: "2026-12-20", total: 50000, count: 3 }], "2026-12-21", 3);
    expect(points.map((p) => p.key)).toEqual(["2026-12-19", "2026-12-20", "2026-12-21"]);
    expect(points.map((p) => p.total)).toEqual([0, 50000, 0]);
    expect(points[1].label).toBe("20 Des");
    expect(points[1].count).toBe(3);
  });

  it("bulanan: berurutan, bulan kosong bernilai 0", () => {
    const points = buildMonthlySeries([{ key: "2026-11", total: 900000, count: 40 }], "2026-12", 3);
    expect(points.map((p) => p.key)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(points.map((p) => p.total)).toEqual([0, 900000, 0]);
    expect(points[1].label).toBe("Nov 2026");
  });
});