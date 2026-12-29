"use client";

import { useActionState } from "react";
import { createProductAction } from "@/app/(app)/gudang/barang/actions";
import { initialFormState } from "@/lib/form-state";
import { KIND_LABELS } from "@/lib/labels";
import { productKinds } from "@/lib/validators/product";

type Option = { id: string; name: string };

const inputClass = "mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";

export function ProductForm({
  categories,
  units,
  canSetSellingPrice,
}: {
  categories: Option[];
  units: Option[];
  canSetSellingPrice: boolean;
}) {
  const [state, formAction, pending] = useActionState(createProductAction, initialFormState);
  const err = (field: string) =>
    state.errors?.[field]?.[0] ? (
      <span className="mt-1 block text-sm text-red-700">{state.errors[field]![0]}</span>
    ) : null;

  return (
    <form action={formAction} className="space-y-4 rounded-xl bg-white p-6 text-gray-900 shadow">
      {state.message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <label className="block text-sm font-medium">
        Nama barang
        <input name="name" className={inputClass} />
        {err("name")}
      </label>

      <label className="block text-sm font-medium">
        Kode barang
        <input name="sku" placeholder="Contoh: BB-KENTANG" className={inputClass} />
        {err("sku")}
      </label>

      <label className="block text-sm font-medium">
        Jenis barang
        <select name="kind" defaultValue="" className={inputClass}>
          <option value="" disabled>
            Pilih jenis
          </option>
          {productKinds.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </select>
        {err("kind")}
      </label>

      <label className="block text-sm font-medium">
        Kategori (boleh dikosongkan)
        <select name="categoryId" defaultValue="" className={inputClass}>
          <option value="">Tanpa kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm font-medium">
        Satuan dasar
        <select name="baseUnitId" defaultValue="" className={inputClass}>
          <option value="" disabled>
            Pilih satuan
          </option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        {err("baseUnitId")}
      </label>

      <label className="block text-sm font-medium">
        Harga beli per satuan dasar (Rp)
        <input name="purchasePrice" inputMode="numeric" defaultValue="0" className={inputClass} />
        {err("purchasePrice")}
      </label>

      {canSetSellingPrice && (
        <label className="block text-sm font-medium">
          Harga jual (Rp, isi jika barang dijual)
          <input name="sellingPrice" inputMode="numeric" className={inputClass} />
          {err("sellingPrice")}
        </label>
      )}

      <label className="block text-sm font-medium">
        Stok minimum
        <input name="minStock" inputMode="decimal" defaultValue="0" className={inputClass} />
        {err("minStock")}
      </label>

      <label className="flex items-start gap-3 text-sm font-medium">
        <input type="checkbox" name="offersTemperature" className="mt-1 h-5 w-5" />
        <span>
          Tawarkan pilihan Hangat atau Dingin di Kasir
          <span className="block font-normal text-gray-600">Hanya untuk produk jadi, misalnya minuman.</span>
        </span>
      </label>

      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded bg-emerald-600 font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Simpan"}
      </button>
    </form>
  );
}