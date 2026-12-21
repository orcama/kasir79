"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { productionSchema } from "@/lib/validators/production";
import { requireRole } from "@/server/auth/guard";
import { ServiceError } from "@/server/services/product-service";
import { createProduction } from "@/server/services/production-service";

export async function createProductionAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");

  const parsed = productionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Periksa kembali isian.",
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    await createProduction(parsed.data, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/pengolahan");
  revalidatePath("/gudang/persediaan");
  revalidatePath("/gudang/riwayat");
  redirect("/gudang/pengolahan?ok=1");
}