"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  type UserFormState,
} from "@/lib/validators/user";
import { requireRole } from "@/server/auth/guard";
import { ServiceError } from "@/server/services/product-service";
import { createUser, resetPassword, updateUser } from "@/server/services/user-service";

const flag = (fd: FormData, key: string) => fd.get(key) === "on";
const text = (fd: FormData, key: string) => String(fd.get(key) ?? "");

async function run(work: () => Promise<string>): Promise<UserFormState> {
  try {
    const message = await work();
    revalidatePath("/owner/pengguna");
    return { ok: true, message };
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }
}

export async function createUserAction(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const actor = await requireRole("OWNER");
  const parsed = createUserSchema.safeParse({
    name: text(formData, "name"),
    username: text(formData, "username"),
    email: text(formData, "email"),
    role: text(formData, "role"),
    password: text(formData, "password"),
    canEditRecipes: flag(formData, "canEditRecipes"),
    canVoidSales: flag(formData, "canVoidSales"),
    canViewHistory: flag(formData, "canViewHistory"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa isian yang bertanda merah.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  return run(async () => {
    await createUser(parsed.data, actor.id);
    return `Pengguna ${parsed.data.name} berhasil dibuat.`;
  });
}

export async function updateUserAction(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const actor = await requireRole("OWNER");
  const parsed = updateUserSchema.safeParse({
    id: text(formData, "id"),
    name: text(formData, "name"),
    role: text(formData, "role"),
    isActive: flag(formData, "isActive"),
    canEditRecipes: flag(formData, "canEditRecipes"),
    canVoidSales: flag(formData, "canVoidSales"),
    canViewHistory: flag(formData, "canViewHistory"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa isian yang bertanda merah.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  return run(async () => {
    await updateUser(parsed.data, actor.id);
    return "Perubahan disimpan.";
  });
}

export async function resetPasswordAction(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const actor = await requireRole("OWNER");
  const parsed = resetPasswordSchema.safeParse({
    id: text(formData, "id"),
    password: text(formData, "password"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa isian yang bertanda merah.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  return run(async () => {
    await resetPassword(parsed.data.id, parsed.data.password, actor.id);
    return "Password diganti. Beri tahu pengguna password barunya.";
  });
}