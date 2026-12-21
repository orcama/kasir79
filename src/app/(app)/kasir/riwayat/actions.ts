"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/lib/form-state";
import { requireRole } from "@/server/auth/guard";
import { ServiceError } from "@/server/services/product-service";
import { voidSale } from "@/server/services/sale-service";

export async function voidSaleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireRole("OWNER", "KASIR");
  const saleId = String(formData.get("saleId") ?? "");
  const reason = String(formData.get("reason") ?? "");
  if (!saleId) return { ok: false, message: "Transaksi tidak valid." };

  try {
    await voidSale(saleId, reason, user.id);
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }

  revalidatePath("/kasir");
  revalidatePath("/kasir/riwayat");
  revalidatePath("/gudang/persediaan");
  revalidatePath("/gudang/riwayat");
  return { ok: true, message: "Transaksi dibatalkan. Stok sudah dikembalikan." };
}