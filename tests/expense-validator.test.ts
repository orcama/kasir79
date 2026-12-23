import { describe, expect, it } from "vitest";
import { EXPENSE_LABELS, EXPENSE_CATEGORIES } from "../src/lib/expenses";
import { createExpenseSchema, updateExpenseSchema, voidExpenseSchema } from "../src/lib/validators/expense";

const valid = {
  idempotencyKey: "kunci-12345678",
  date: "2026-12-22",
  category: "RENT",
  description: "  Sewa kios Desember ",
  amount: "1.500.000",
  note: "  ",
};

describe("validator biaya operasional", () => {
  it("merapikan keterangan, jumlah dengan titik ribuan, dan catatan kosong", () => {
    const r = createExpenseSchema.parse(valid);
    expect(r.description).toBe("Sewa kios Desember");
    expect(r.amount).toBe(1500000);
    expect(r.note).toBeNull();
  });

  it("menolak jumlah nol, huruf, koma, atau terlalu besar", () => {
    expect(createExpenseSchema.safeParse({ ...valid, amount: "0" }).success).toBe(false);
    expect(createExpenseSchema.safeParse({ ...valid, amount: "" }).success).toBe(false);
    expect(createExpenseSchema.safeParse({ ...valid, amount: "abc" }).success).toBe(false);
    expect(createExpenseSchema.safeParse({ ...valid, amount: "1,5" }).success).toBe(false);
    expect(createExpenseSchema.safeParse({ ...valid, amount: "2000000000" }).success).toBe(false);
  });

  it("menolak tanggal yang tidak ada di kalender", () => {
    expect(createExpenseSchema.safeParse({ ...valid, date: "2026-02-30" }).success).toBe(false);
    expect(createExpenseSchema.safeParse({ ...valid, date: "22-12-2026" }).success).toBe(false);
  });

  it("menolak jenis biaya yang tidak dikenal dan keterangan kosong", () => {
    expect(createExpenseSchema.safeParse({ ...valid, category: "LAIN" }).success).toBe(false);
    const r = createExpenseSchema.safeParse({ ...valid, description: "  " });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.flatten().fieldErrors.description?.[0]).toBe("Keterangan wajib diisi.");
  });

  it("setiap jenis biaya punya label", () => {
    for (const c of EXPENSE_CATEGORIES) expect(EXPENSE_LABELS[c].length).toBeGreaterThan(0);
  });

  it("ubah tidak butuh kunci, batalkan butuh alasan", () => {
    const { idempotencyKey: _unused, ...rest } = valid;
    expect(updateExpenseSchema.safeParse({ id: "x", ...rest }).success).toBe(true);
    expect(voidExpenseSchema.safeParse({ id: "x", reason: "ab" }).success).toBe(false);
    expect(voidExpenseSchema.safeParse({ id: "x", reason: "Salah catat" }).success).toBe(true);
  });
});