import { describe, expect, it } from "vitest";
import { categorySchema, deleteSchema, supplierSchema, unitSchema } from "../src/lib/validators/master";

describe("validator data master", () => {
  it("pemasok: merapikan nama dan mengubah telepon kosong menjadi null", () => {
    const r = supplierSchema.parse({ id: "", name: "  Toko Maju ", phone: "  ", isActive: true });
    expect(r.name).toBe("Toko Maju");
    expect(r.phone).toBeNull();
    expect(r.id).toBeUndefined();
  });

  it("pemasok: menerima nomor telepon yang wajar dan menolak huruf", () => {
    expect(supplierSchema.safeParse({ name: "A", phone: "(021) 555-1234 +62 812", isActive: true }).success).toBe(true);
    const bad = supplierSchema.safeParse({ name: "A", phone: "0812abc", isActive: true });
    expect(bad.success).toBe(false);
  });

  it("pemasok: nama wajib diisi dengan pesan Indonesia", () => {
    const r = supplierSchema.safeParse({ name: "   ", phone: "", isActive: true });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.flatten().fieldErrors.name?.[0]).toBe("Nama pemasok wajib diisi.");
  });

  it("satuan: nama dan simbol wajib, simbol maksimal 10", () => {
    expect(unitSchema.safeParse({ name: "Ikat", symbol: "ikt" }).success).toBe(true);
    expect(unitSchema.safeParse({ name: "Ikat", symbol: "" }).success).toBe(false);
    expect(unitSchema.safeParse({ name: "Ikat", symbol: "x".repeat(11) }).success).toBe(false);
  });

  it("kategori: nama wajib dan dibatasi 100 huruf", () => {
    expect(categorySchema.safeParse({ name: "Bumbu" }).success).toBe(true);
    expect(categorySchema.safeParse({ name: "" }).success).toBe(false);
    expect(categorySchema.safeParse({ name: "x".repeat(101) }).success).toBe(false);
  });

  it("hapus: id wajib ada", () => {
    expect(deleteSchema.safeParse({ id: "abc" }).success).toBe(true);
    expect(deleteSchema.safeParse({ id: "" }).success).toBe(false);
  });
});