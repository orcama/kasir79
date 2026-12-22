import { z } from "zod";

export const ROLES = ["OWNER", "ADMIN_GUDANG", "KASIR"] as const;

/** Hasil aksi formulir pengguna. fieldErrors berisi pesan per kolom. */
export type UserFormState = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[] | undefined>;
} | null;

const name = z.string().trim().min(1, "Nama wajib diisi.").max(80, "Nama maksimal 80 huruf.");

const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username minimal 3 karakter.")
  .max(30, "Username maksimal 30 karakter.")
  .regex(/^[a-z0-9._-]+$/, "Username hanya boleh huruf kecil, angka, titik, garis bawah, dan strip.");

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(120, "Email terlalu panjang.")
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Format email tidak benar.");

// bcrypt hanya membaca 72 byte pertama, jadi batasnya 72.
const password = z.string().min(8, "Password minimal 8 karakter.").max(72, "Password maksimal 72 karakter.");

const role = z.enum(ROLES, "Pilih peran.");

const flags = {
  canEditRecipes: z.boolean(),
  canVoidSales: z.boolean(),
  canViewHistory: z.boolean(),
};

export const createUserSchema = z.object({ name, username, email, role, password, ...flags });

export const updateUserSchema = z.object({
  id: z.string().min(1),
  name,
  role,
  isActive: z.boolean(),
  ...flags,
});

export const resetPasswordSchema = z.object({ id: z.string().min(1), password });