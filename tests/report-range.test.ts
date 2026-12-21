import { describe, expect, it } from "vitest";
import { daysBetween, groupSeries, isValidDay, parseRange, weekStart } from "../src/lib/report";

describe("filter rentang laporan", () => {
  it("bawaan: 30 hari terakhir sampai hari ini, per hari", () => {
    expect(parseRange({}, "2026-12-21")).toEqual({
      from: "2026-11-22",
      to: "2026-12-21",
      per: "day",
      notice: null,
    });
  });

  it("nilai tidak valid diganti bawaan", () => {
    const r = parseRange({ from: "bukan-tanggal", to: "2026-02-31", per: "tahun" }, "2026-12-21");
    expect(r.to).toBe("2026-12-21");
    expect(r.from).toBe("2026-11-22");
    expect(r.per).toBe("day");
  });

  it("menukar tanggal yang terbalik", () => {
    const r = parseRange({ from: "2026-12-10", to: "2026-12-01" }, "2026-12-21");
    expect([r.from, r.to]).toEqual(["2026-12-01", "2026-12-10"]);
    expect(r.notice).not.toBeNull();
  });

  it("membatasi rentang maksimal 366 hari", () => {
    const r = parseRange({ from: "2020-01-01", to: "2026-12-21" }, "2026-12-21");
    expect(daysBetween(r.from, r.to)).toBe(366);
    expect(r.to).toBe("2026-12-21");
    expect(r.notice).not.toBeNull();
  });

  it("memvalidasi tanggal kalender", () => {
    expect(isValidDay("2026-12-21")).toBe(true);
    expect(isValidDay("2026-02-30")).toBe(false);
    expect(isValidDay("21-12-2026")).toBe(false);
    expect(isValidDay(undefined)).toBe(false);
  });

  it("menghitung jumlah hari termasuk kedua ujung", () => {
    expect(daysBetween("2026-12-21", "2026-12-21")).toBe(1);
    expect(daysBetween("2026-12-01", "2026-12-31")).toBe(31);
  });
});

describe("pengelompokan deret", () => {
  const days = [
    { key: "2026-12-20", label: "20 Des", total: 10, count: 1 }, // Minggu
    { key: "2026-12-21", label: "21 Des", total: 20, count: 2 }, // Senin
    { key: "2026-12-22", label: "22 Des", total: 30, count: 3 },
  ];

  it("minggu dimulai hari Senin", () => {
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
    expect(weekStart("2026-12-27")).toBe("2026-12-21");
    expect(weekStart("2026-12-20")).toBe("2026-12-14");
  });

  it("per hari tidak mengubah deret", () => {
    expect(groupSeries(days, "day")).toEqual(days);
  });

  it("per minggu menjumlahkan Senin sampai Minggu", () => {
    const weeks = groupSeries(days, "week");
    expect(weeks.map((w) => [w.key, w.total, w.count])).toEqual([
      ["2026-12-14", 10, 1],
      ["2026-12-21", 50, 5],
    ]);
    expect(weeks[1].label).toBe("Mgg 21 Des");
  });

  it("per bulan menjumlahkan dalam bulan yang sama", () => {
    const months = groupSeries(
      [...days, { key: "2027-01-02", label: "2 Jan", total: 5, count: 1 }],
      "month",
    );
    expect(months.map((m) => [m.key, m.total])).toEqual([
      ["2026-12", 60],
      ["2027-01", 5],
    ]);
    expect(months[0].label).toBe("Des 2026");
  });

  it("tidak mengubah data masukan", () => {
    const copy = days.map((d) => ({ ...d }));
    groupSeries(days, "week");
    expect(days).toEqual(copy);
  });
});