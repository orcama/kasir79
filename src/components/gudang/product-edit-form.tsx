"use client";

import { startTransition, useActionState } from "react";
import {
  deleteProductAction,
  setProductActiveAction,
  updateProductAction,
} from "@/app/(app)/gudang/barang/actions";
import { initialFormState } from "@/lib/form-state";
import { KIND_LABELS } from "@/lib/labels";
import { productKinds, type ProductKindName } from "@/lib/validators/product";

type Option = { id: string; name: string };

const inputClass = "mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";
const lockedClass = "mt-1 flex h-12 items-center rounded border bg-gray-50 px-3 font-normal text-gray-700";

export function ProductEditForm({
  product,
  categories,
  units,
  canSetSellingPrice,
  identityLocked,
  unitLocked,
  unitLockReason,
}: {
  product: {
    id: string;
    name: string;
    sku: string;
    kind: ProductKindName;
    categoryId: string | null;
    baseUnitId: string;
    purchasePrice: number;
    sellingPrice: number | null;
    minStock: string;
    offersTemperature: boolean;
  };
  categories: Option[];
  units: Option[];
  canSetSellingPrice: boolean;
  identityLocked: boolean;
  unitLocked: boolean;
  unitLockReason: "history" | "conversions" | null;
}) {
  const [state, formAction, pending] = useActionState(updateProductAction, initialFormState);
  const err = (field: string) =>
    state.errors?.[field]?.[0] ? (
      <span className="mt-1 block text-sm text-red-700">{state.errors[field]![0]}</span>
    ) : null;

  // Dikirim lewat onSubmit supaya isian tidak kembali ke nilai lama saat ada kesalahan.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  const unitName = units.find((u) => u.id === product.baseUnitId)?.name ?? "";

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl bg-white p-6 text-gray-900 shadow">
      {state.message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}
      {identityLocked && (
        <p className="rounded bg-yellow-50 p-3 text-sm text-yellow-900">
          Kode, jenis, dan satuan dasar dikunci karena barang ini sudah punya riwayat (stok, pembelian,
          penjualan, atau resep). Ini menjaga angka stok dan laporan tetap benar.
        </p>
      )}
      {!identityLocked && unitLockReason === "conversions" && (
        <p className="rounded bg-yellow-50 p-3 text-sm text-yellow-900">
          Satuan dasar dikunci selama barang punya aturan konversi. Hapus konversinya dulu untuk menggantinya.
        </p>
      )}

      <input type="hidden" name="id" value={product.id} />

      <label className="block text-sm font-medium">
        Nama barang
        <input name="name" defaultValue={product.name} className={inputClass} />
        {err("name")}
      </label>

      {identityLocked ? (
        <div className="text-sm font-medium">
          Kode barang
          <input type="hidden" name="sku" value={product.sku} />
          <p className={`${lockedClass} font-mono`}>{product.sku}</p>
        </div>
      ) : (
        <label className="block text-sm font-medium">
          Kode barang
          <input name="sku" defaultValue={product.sku} className={inputClass} />
          {err("sku")}
        </label>
      )}

      {identityLocked ? (
        <div className="text-sm font-medium">
          Jenis barang
          <input type="hidden" name="kind" value={product.kind} />
          <p className={lockedClass}>{KIND_LABELS[product.kind]}</p>
        </div>
      ) : (
        <label className="block text-sm font-medium">
          Jenis barang
          <select name="kind" defaultValue={product.kind} className={inputClass}>
            {productKinds.map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </select>
          {err("kind")}
        </label>
      )}

      <label className="block text-sm font-medium">
        Kategori (boleh dikosongkan)
        <select name="categoryId" defaultValue={product.categoryId ?? ""} className={inputClass}>
          <option value="">Tanpa kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      {unitLocked ? (
        <div className="text-sm font-medium">
          Satuan dasar
          <input type="hidden" name="baseUnitId" value={product.baseUnitId} />
          <p className={lockedClass}>{unitName}</p>
        </div>
      ) : (
        <label className="block text-sm font-medium">
          Satuan dasar
          <select name="baseUnitId" defaultValue={product.baseUnitId} className={inputClass}>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          {err("baseUnitId")}
        </label>
      )}

      <label className="block text-sm font-medium">
        Harga beli per satuan dasar (Rp)
        <input
          name="purchasePrice"
          inputMode="numeric"
          defaultValue={String(product.purchasePrice)}
          className={inputClass}
        />
        {err("purchasePrice")}
      </label>

      {canSetSellingPrice && (
        <label className="block text-sm font-medium">
          Harga jual (Rp, kosongkan jika tidak dijual)
          <input
            name="sellingPrice"
            inputMode="numeric"
            defaultValue={product.sellingPrice === null ? "" : String(product.sellingPrice)}
            className={inputClass}
          />
          {err("sellingPrice")}
        </label>
      )}

      <label className="block text-sm font-medium">
        Stok minimum
        <input name="minStock" inputMode="decimal" defaultValue={product.minStock} className={inputClass} />
        {err("minStock")}
      </label>

      <label className="flex items-start gap-3 text-sm font-medium">
        <input
          type="checkbox"
          name="offersTemperature"
          defaultChecked={product.offersTemperature}
          className="mt-1 h-5 w-5"
        />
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
        {pending ? "Menyimpan..." : "Simpan perubahan"}
      </button>
    </form>
  );
}

export function ProductActiveForm({ id, name, isActive }: { id: string; name: string; isActive: boolean }) {
  const [state, formAction, pending] = useActionState(setProductActiveAction, initialFormState);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isActive && !window.confirm(`Nonaktifkan ${name}? Riwayat lama tetap ada. Barang bisa diaktifkan lagi.`)) {
      return;
    }
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl bg-white p-6 text-gray-900 shadow">
      <h2 className="text-lg font-semibold">Status barang</h2>
      <p className="text-sm text-gray-600">
        {isActive
          ? "Barang aktif. Menonaktifkan akan menyembunyikannya dari pilihan baru (menu Kasir, Pembelian, Pengolahan, dan Resep). Riwayat lama tidak berubah."
          : "Barang nonaktif dan tidak muncul di pilihan baru. Aktifkan lagi jika ingin dipakai."}
      </p>
      {state.message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={String(!isActive)} />
      <button
        type="submit"
        disabled={pending}
        className={`h-12 rounded px-6 font-semibold disabled:opacity-60 ${
          isActive ? "border border-red-300 text-red-700" : "bg-emerald-600 text-white"
        }`}
      >
        {pending ? "Memproses..." : isActive ? "Nonaktifkan barang" : "Aktifkan barang"}
      </button>
    </form>
  );
}

export function ProductDeleteForm({
  id,
  name,
  hasConversions,
}: {
  id: string;
  name: string;
  hasConversions: boolean;
}) {
  const [state, formAction, pending] = useActionState(deleteProductAction, initialFormState);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const extra = hasConversions ? " Aturan konversinya ikut terhapus." : "";
    if (!window.confirm(`Hapus ${name} secara permanen? Tindakan ini tidak bisa dibatalkan.${extra}`)) return;
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-red-200 bg-white p-6 text-gray-900 shadow">
      <h2 className="text-lg font-semibold text-red-800">Hapus barang</h2>
      <p className="text-sm text-gray-600">
        Barang ini belum pernah dipakai, jadi aman dihapus permanen. Gunakan ini untuk barang yang salah ketik atau
        terdaftar ganda. Setelah barang dipakai di stok, pembelian, penjualan, atau resep, hanya Nonaktifkan yang
        tersedia.
      </p>
      {state.message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded bg-red-700 px-6 font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Menghapus..." : "Hapus permanen"}
      </button>
    </form>
  );
}