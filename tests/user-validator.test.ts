import { describe, expect, it } from "vitest";
import { createUserSchema, resetPasswordSchema, updateUserSchema } from "../src/lib/validators/user";

const valid = {
  name: "  Sari  ",
  username: "  Sari_K ",
  email: " SARI@Toko.com ",
  role: "KASIR",
  password: "rahasia123",
  canEditRecipes: false,
  canVoidSales: true,
  canViewHistory: false,
};

describe("validator pengguna", () => {
  it("merapikan nama, username, dan email", () => {
    const r = createUserSchema.parse(valid);
    expect(r.name).toBe("Sari");
    expect(r.username).toBe("sari_k");
    expect(r.email).toBe("sari@toko.com");
  });

  it("menolak username dengan spasi atau huruf aneh", () => {
    expect(createUserSchema.safeParse({ ...valid, username: "sari k" }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...valid, username: "sa" }).success).toBe(false);
  });

  it("menolak email yang bentuknya salah", () => {
    expect(createUserSchema.safeParse({ ...valid, email: "bukan-email" }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...valid, email: "owner@demo.local" }).success).toBe(true);
  });

  it("password 8 sampai 72 karakter", () => {
    expect(createUserSchema.safeParse({ ...valid, password: "pendek1" }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...valid, password: "a".repeat(73) }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ id: "x", password: "a".repeat(72) }).success).toBe(true);
  });

  it("menolak peran yang tidak dikenal", () => {
    expect(createUserSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(false);
  });

  it("pesan kesalahan berbahasa Indonesia per kolom", () => {
    const r = createUserSchema.safeParse({ ...valid, name: "", password: "x" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const errors = r.error.flatten().fieldErrors;
      expect(errors.name?.[0]).toBe("Nama wajib diisi.");
      expect(errors.password?.[0]).toBe("Password minimal 8 karakter.");
    }
  });

  it("skema ubah pengguna tidak meminta password", () => {
    expect(
      updateUserSchema.safeParse({
        id: "abc",
        name: "Sari",
        role: "KASIR",
        isActive: true,
        canEditRecipes: false,
        canVoidSales: false,
        canViewHistory: true,
      }).success,
    ).toBe(true);
  });
});