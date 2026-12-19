"use client";

import { useActionState } from "react";
import { addConversionAction } from "@/app/(app)/gudang/barang/[id]/konversi/actions";
import { initialFormState } from "@/lib/form-state";

type Option = { id: string; name: string };

const inputClass = "mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";

export function ConversionForm({
  productId,
  units,
  baseUnitName,
}: {
  productId: string;
  units: Option[];
  baseUnitName: string;
}) {
  const [state, formAction, pending] = useActionState(
    addConversionAction.bind(null, productId),
    initialFormState,
  );
  const err = (field: string) =>
    state.errors?.[field]?.[0] ? (
      <span className="mt-1 block text-sm text-red-700">{state.errors[field]![0]}</span>
    ) : null;

  return (
    <form action={formAction} className="space-y-4 rounded-xl bg-white p-6 text-gray-900 shadow">
      <h2 className="text-lg font-semibold">Tambah aturan konversi</h2>
      {state.message && (
        <p
          role="alert"
          className={`rounded p-3 text-sm ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}
        >
          {state.message}
        </p>
      )}

      <label className="block text-sm font-medium">
        Satuan beli
        <select name="unitId" defaultValue="" className={inputClass}>
          <option value="" disabled>
            Pilih satuan
          </option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        {err("unitId")}
      </label>

      <label className="block text-sm font-medium">
        Isi per 1 satuan beli (dalam {baseUnitName})
        <input name="factor" inputMode="decimal" placeholder="Contoh: 20" className={inputClass} />
        {err("factor")}
      </label>

      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded bg-emerald-600 font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Simpan aturan"}
      </button>
    </form>
  );
}