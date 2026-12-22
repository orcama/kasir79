"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  categorySchema,
  deleteSchema,
  supplierSchema,
  unitSchema,
  type MasterFormState,
} from "@/lib/validators/master";
import { requireRole } from "@/server/auth/guard";
import {
  deleteCategory,
  deleteSupplier,
  deleteUnit,
  saveCategory,
  saveSupplier,
  saveUnit,
} from "@/server/services/master-service";
import { ServiceError } from "@/server/services/product-service";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "");
const flag = (fd: FormData, key: string) => fd.get(key) === "on";

async function run(path: string, work: () => Promise<string>): Promise<MasterFormState> {
  try {
    const message = await work();
    revalidatePath(path);
    return { ok: true, message };
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }
}

const INVALID = "Periksa isian yang bertanda merah.";

export async function saveSupplierAction(_prev: MasterFormState, formData: FormData): Promise<MasterFormState> {
  const actor = await requireRole("OWNER", "ADMIN_GUDANG");
  const parsed = supplierSchema.safeParse({
    id: text(formData, "id"),
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    isActive: flag(formData, "isActive"),
  });
  if (!parsed.success) {
    return { ok: false, message: INVALID, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  return run("/gudang/pemasok", async () => {
    await saveSupplier(parsed.data, actor.id);
    return `Pemasok ${parsed.data.name} disimpan.`;
  });
}

export async function deleteSupplierAction(_prev: MasterFormState, formData: FormData): Promise<MasterFormState> {
  const actor = await requireRole("OWNER", "ADMIN_GUDANG");
  const parsed = deleteSchema.safeParse({ id: text(formData, "id") });
  if (!parsed.success) return { ok: false, message: "Data tidak lengkap." };
  return run("/gudang/pemasok", async () => {
    await deleteSupplier(parsed.data.id, actor.id);
    return "Pemasok dihapus.";
  });
}

export async function saveUnitAction(_prev: MasterFormState, formData: FormData): Promise<MasterFormState> {
  const actor = await requireRole("OWNER", "ADMIN_GUDANG");
  const parsed = unitSchema.safeParse({
    id: text(formData, "id"),
    name: text(formData, "name"),
    symbol: text(formData, "symbol"),
  });
  if (!parsed.success) {
    return { ok: false, message: INVALID, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  return run("/gudang/satuan", async () => {
    await saveUnit(parsed.data, actor.id);
    return `Satuan ${parsed.data.name} disimpan.`;
  });
}

export async function deleteUnitAction(_prev: MasterFormState, formData: FormData): Promise<MasterFormState> {
  const actor = await requireRole("OWNER", "ADMIN_GUDANG");
  const parsed = deleteSchema.safeParse({ id: text(formData, "id") });
  if (!parsed.success) return { ok: false, message: "Data tidak lengkap." };
  return run("/gudang/satuan", async () => {
    await deleteUnit(parsed.data.id, actor.id);
    return "Satuan dihapus.";
  });
}

export async function saveCategoryAction(_prev: MasterFormState, formData: FormData): Promise<MasterFormState> {
  const actor = await requireRole("OWNER", "ADMIN_GUDANG");
  const parsed = categorySchema.safeParse({ id: text(formData, "id"), name: text(formData, "name") });
  if (!parsed.success) {
    return { ok: false, message: INVALID, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  return run("/gudang/kategori", async () => {
    await saveCategory(parsed.data, actor.id);
    return `Kategori ${parsed.data.name} disimpan.`;
  });
}

export async function deleteCategoryAction(_prev: MasterFormState, formData: FormData): Promise<MasterFormState> {
  const actor = await requireRole("OWNER", "ADMIN_GUDANG");
  const parsed = deleteSchema.safeParse({ id: text(formData, "id") });
  if (!parsed.success) return { ok: false, message: "Data tidak lengkap." };
  return run("/gudang/kategori", async () => {
    await deleteCategory(parsed.data.id, actor.id);
    return "Kategori dihapus.";
  });
}