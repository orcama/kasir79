"use client";

import { useActionState } from "react";
import { deleteRecipeAction } from "@/app/(app)/gudang/resep/actions";
import { initialFormState } from "@/lib/form-state";

export function RecipeDeleteForm({
  productId,
  productName,
}: {
  productId: string;
  productName: string;
}) {
  const [state, formAction, pending] = useActionState(deleteRecipeAction, initialFormState);

  return (
    <form
      action={formAction}
      className="space-y-3 rounded-xl border border-red-200 bg-white p-4 text-gray-900 shadow"
    >
      <input type="hidden" name="productId" value={productId} />
      <p className="text-sm font-semibold text-red-800">Hapus resep</p>
      <p className="text-sm text-gray-600">
        Resep dihapus dan produk disembunyikan dari menu kasir. Riwayat penjualan tetap aman.
        Produk bisa diaktifkan lagi dari menu Barang.
      </p>
      {state.message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        onClick={(e) => {
          if (
            !window.confirm(
              `Hapus resep ${productName}? Produk akan disembunyikan dari menu kasir.`,
            )
          ) {
            e.preventDefault();
          }
        }}
        className="h-12 rounded border border-red-300 px-6 font-semibold text-red-700 disabled:opacity-60"
      >
        {pending ? "Menghapus..." : "Hapus resep"}
      </button>
    </form>
  );
}