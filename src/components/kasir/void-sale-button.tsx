"use client";

import { useActionState, useState } from "react";
import { voidSaleAction } from "@/app/(app)/kasir/riwayat/actions";
import { initialFormState } from "@/lib/form-state";

export function VoidSaleButton({ saleId, receiptNo }: { saleId: string; receiptNo: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(voidSaleAction, initialFormState);

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="h-10 rounded border px-3 text-sm text-red-700">
        Batalkan
      </button>
    );
  }

  return (
    <form action={formAction} className="w-64 space-y-2 rounded-lg border bg-red-50 p-3 text-sm">
      <input type="hidden" name="saleId" value={saleId} />
      <p className="font-medium">Batalkan {receiptNo}? Stok akan dikembalikan.</p>
      <input
        name="reason"
        placeholder="Alasan (wajib)"
        aria-label="Alasan pembatalan"
        className="h-11 w-full rounded border border-gray-300 bg-white px-3 text-gray-900"
      />
      {state.message && (
        <p role="alert" className={state.ok ? "text-emerald-800" : "text-red-700"}>
          {state.message}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="h-11 flex-1 rounded bg-red-600 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Memproses..." : "Ya, batalkan"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="h-11 flex-1 rounded border bg-white">
          Tutup
        </button>
      </div>
    </form>
  );
}