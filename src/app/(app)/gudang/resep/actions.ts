"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { recipeSchema } from "@/lib/validators/recipe";
import { requireRole } from "@/server/auth/guard";
import { ServiceError } from "@/server/services/product-service";
import { deleteRecipe, saveRecipe } from "@/server/services/recipe-service";

export async function saveRecipeAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");

  let items: unknown;
  try {
    items = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { ok: false, message: "Data resep tidak valid. Muat ulang halaman lalu coba lagi." };
  }

  const parsed = recipeSchema.safeParse({
    productId: String(formData.get("productId") ?? ""),
    note: String(formData.get("note") ?? ""),
    items,
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Periksa kembali isian.",
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    await saveRecipe(parsed.data, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/resep");
  revalidatePath(`/gudang/resep/${parsed.data.productId}`);
  redirect("/gudang/resep?ok=1");
}

export async function deleteRecipeAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");
  const productId = String(formData.get("productId") ?? "");
  if (!productId) return { ok: false, message: "Produk tidak ditemukan." };

  try {
    await deleteRecipe(productId, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/resep");
  revalidatePath("/gudang/barang");
  revalidatePath("/kasir");
  redirect("/gudang/resep?dihapus=1");
}