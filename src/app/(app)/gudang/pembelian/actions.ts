"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { purchaseSchema } from "@/lib/validators/purchase";
import { requireRole } from "@/server/auth/guard";
import { ServiceError } from "@/server/services/product-service";
import { createPurchase } from "@/server/services/purchase-service";

export async function createPurchaseAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");

  let items: unknown;
  try {
    items = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { ok: false, message: "Data barang tidak valid. Muat ulang halaman lalu coba lagi." };
  }

  const parsed = purchaseSchema.safeParse({
    supplierName: String(formData.get("supplierName") ?? ""),
    date: String(formData.get("date") ?? ""),
    note: String(formData.get("note") ?? ""),
    idempotencyKey: String(formData.get("idempotencyKey") ?? ""),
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
    await createPurchase(parsed.data, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/pembelian");
  revalidatePath("/gudang/persediaan");
  redirect("/gudang/pembelian");
}