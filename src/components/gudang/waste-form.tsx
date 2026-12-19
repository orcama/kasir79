"use client";

import { useActionState, useState } from "react";
import { createWasteAction } from "@/app/(app)/gudang/terbuang/actions";
import { initialFormState } from "@/lib/form-state";

type ProductOpt = { id: string; name: string; unitName: string; quantity: number };

const inputClass = "mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";

export function WasteForm({ products }: { products: ProductOpt[] }) {
  const [state, formAction, pending] = useActionState(createWasteAction, initialFormState);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");

  const selected = products.find((p) => p.id === productId);
  const err = (field: string) =>
    state.errors?.[field]?.[0] ? (
      <span className="mt-1 block text-sm text-red-700">{state.errors[field]![0]}</span>
    ) : null;

  return (
    <form action={formAction} className="space-y-4 rounded-xl bg-white p-6 text-gray-900 shadow">
      <h2 className="text-lg font-semibold">Catat bahan terbuang</h2>
      {state.message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <label className="block text-sm font-medium">
        Barang
        <select
          name="productId"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          className={inputClass}
        >
          <option value="" disabled>
            Pilih barang
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} (stok {p.quantity} {p.unitName})
            </option>
          ))}
        </select>
        {err("productId")}
      </label>

      <label className="block text-sm font-medium">
        Jumlah terbuang{selected ? ` (${selected.unitName})` : ""}
        <input
          name="quantity"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          inputMode="decimal"
          placeholder="Contoh: 1.5"
          className={inputClass}
        />
        {err("quantity")}
      </label>

      <label className="block text-sm font-medium">
        Alasan
        <input
          name="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Contoh: busuk, tumpah, kedaluwarsa"
          className={inputClass}
        />
        {err("reason")}
      </label>

      <button
        type="submit"
        disabled={pending}
        onClick={(e) => {
          if (!window.confirm("Catat bahan terbuang ini? Stok akan berkurang.")) e.preventDefault();
        }}
        className="h-12 w-full rounded bg-emerald-600 font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Simpan"}
      </button>
    </form>
  );
}