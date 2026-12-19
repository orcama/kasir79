"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { opnameSchema } from "@/lib/validators/opname";
import { requireRole } from "@/server/auth/guard";
import { createOpname } from "@/server/services/opname-service";
import { ServiceError } from "@/server/services/product-service";

export async function createOpnameAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");

  let items: unknown;
  try {
    items = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { ok: false, message: "Data cek stok tidak valid. Muat ulang halaman lalu coba lagi." };
  }

  const parsed = opnameSchema.safeParse({
    idempotencyKey: String(formData.get("idempotencyKey") ?? ""),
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
    await createOpname(parsed.data, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/gudang/cek-stok");
  revalidatePath("/gudang/persediaan");
  revalidatePath("/gudang/riwayat");
  redirect("/gudang/cek-stok?ok=1");
}