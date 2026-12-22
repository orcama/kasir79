"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { productSchema } from "@/lib/validators/product";
import { requireRole } from "@/server/auth/guard";
import {
  createProduct,
  deleteProduct,
  ServiceError,
  setProductActive,
  updateProduct,
} from "@/server/services/product-service";

export async function createProductAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");

  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali isian yang ditandai.",
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  // Harga jual hanya boleh diatur Pemilik.
  const input = {
    ...parsed.data,
    sellingPrice: user.role === "OWNER" ? parsed.data.sellingPrice : undefined,
  };

  try {
    await createProduct(input, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/barang");
  redirect("/gudang/barang");
}

export async function updateProductAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");
  const id = String(formData.get("id") ?? "");

  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali isian yang ditandai.",
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    await updateProduct(id, parsed.data, user.id, user.role === "OWNER");
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/barang");
  redirect("/gudang/barang");
}

export async function setProductActiveAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "true";

  try {
    await setProductActive(id, active, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/barang");
  redirect("/gudang/barang");
}

export async function deleteProductAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");
  const id = String(formData.get("id") ?? "");

  try {
    await deleteProduct(id, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/barang");
  redirect("/gudang/barang");
}