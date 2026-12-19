"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { conversionSchema } from "@/lib/validators/conversion";
import { requireRole } from "@/server/auth/guard";
import { addConversion, removeConversion, ServiceError } from "@/server/services/product-service";

export async function addConversionAction(
  productId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");

  const parsed = conversionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali isian yang ditandai.",
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    await addConversion(productId, parsed.data.unitId, parsed.data.factor, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath(`/gudang/barang/${productId}/konversi`);
  return { ok: true, message: "Aturan konversi disimpan." };
}

export async function removeConversionAction(formData: FormData): Promise<void> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");
  const conversionId = String(formData.get("conversionId") ?? "");
  const productId = String(formData.get("productId") ?? "");
  if (!conversionId) return;

  await removeConversion(conversionId, user.id);
  revalidatePath(`/gudang/barang/${productId}/konversi`);
}