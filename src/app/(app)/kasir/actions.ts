"use server";

import { revalidatePath } from "next/cache";
import type { SaleResult } from "@/lib/sale-result";
import { saleSchema } from "@/lib/validators/sale";
import { requireRole } from "@/server/auth/guard";
import { ServiceError } from "@/server/services/product-service";
import { createSale } from "@/server/services/sale-service";
import { getReceipt } from "@/server/services/sale-queries";

export async function createSaleAction(payload: unknown): Promise<SaleResult> {
  const user = await requireRole("OWNER", "KASIR");

  const parsed = saleSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Data pesanan tidak valid." };
  }

  try {
    const sale = await createSale(parsed.data, user.id);
    const receipt = await getReceipt(sale.id);

    revalidatePath("/kasir");
    revalidatePath("/kasir/riwayat");
    revalidatePath("/gudang/persediaan");
    revalidatePath("/gudang/riwayat");

    return {
      ok: true,
      saleId: sale.id,
      receiptNo: sale.receiptNo,
      total: sale.totalAmount,
      change: receipt?.payment?.changeAmount ?? 0,
    };
  } catch (error) {
    if (error instanceof ServiceError) return { ok: false, message: error.message };
    throw error;
  }
}