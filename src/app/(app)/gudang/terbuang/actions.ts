"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { wasteSchema } from "@/lib/validators/waste";
import { requireRole } from "@/server/auth/guard";
import { ServiceError } from "@/server/services/product-service";
import { createWaste } from "@/server/services/waste-service";

export async function createWasteAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");

  const parsed = wasteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali isian yang ditandai.",
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    await createWaste(parsed.data, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/terbuang");
  revalidatePath("/gudang/persediaan");
  revalidatePath("/gudang/riwayat");
  redirect("/gudang/terbuang?ok=1");
}