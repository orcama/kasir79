"use client";

import Decimal from "decimal.js";
import { useActionState, useState } from "react";
import { createPurchaseAction } from "@/app/(app)/gudang/pembelian/actions";
import { lineTotal } from "@/lib/costing";
import { initialFormState } from "@/lib/form-state";
import { formatRupiah } from "@/lib/money";
import { conversionPreview } from "@/lib/units";

type UnitOpt = { id: string; name: string; factor: string };
type ProductOpt = { id: string; name: string; baseUnitName: string; units: UnitOpt[] };
type Row = { key: number; productId: string; unitId: string; quantity: string; unitPrice: string };

const inputClass = "h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";

export function PurchaseForm({
  products,
  supplierNames,
  defaultDate,
  idempotencyKey,
}: {
  products: ProductOpt[];
  supplierNames: string[];
  defaultDate: string;
  idempotencyKey: string;
}) {
  const [state, formAction, pending] = useActionState(createPurchaseAction, initialFormState);
  const [supplierName, setSupplierName] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<Row[]>([
    { key: 1, productId: "", unitId: "", quantity: "", unitPrice: "" },
  ]);
  const [nextKey, setNextKey] = useState(2);

  const productOf = (id: string) => products.find((p) => p.id === id);
  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addRow = () => {
    setRows((rs) => [...rs, { key: nextKey, productId: "", unitId: "", quantity: "", unitPrice: "" }]);
    setNextKey((k) => k + 1);
  };
  const removeRow = (key: number) =>
    setRows((rs) => (rs.length === 1 ? rs : rs.filter((r) => r.key !== key)));

  function rowTotal(row: Row): number {
    try {
      return lineTotal(row.quantity || "0", row.unitPrice || "0");
    } catch {
      return 0;
    }
  }

  function rowPreview(row: Row): string | null {
    const product = productOf(row.productId);
    const unit = product?.units.find((u) => u.id === row.unitId);
    if (!product || !unit) return null;
    try {
      const qty = new Decimal(row.quantity);
      if (qty.lte(0)) return null;
      return conversionPreview(qty, unit.name, qty.mul(unit.factor), product.baseUnitName);
    } catch {
      return null;
    }
  }

  const grandTotal = rows.reduce((sum, r) => sum + rowTotal(r), 0);
  const itemsJson = JSON.stringify(
    rows.map((r) => ({
      productId: r.productId,
      unitId: r.unitId,
      quantity: r.quantity,
      unitPrice: r.unitPrice,
    })),
  );

  return (
    <form action={formAction} className="space-y-6 text-gray-900">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="items" value={itemsJson} />

      {state.message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <div className="grid gap-4 rounded-xl bg-white p-6 shadow sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Supplier
          <input
            name="supplierName"
            list="supplier-list"
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            placeholder="Ketik nama supplier"
            className={`mt-1 ${inputClass}`}
          />
          <datalist id="supplier-list">
            {supplierNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
        <label className="block text-sm font-medium">
          Tanggal
          <input
            name="date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`mt-1 ${inputClass}`}
          />
        </label>
        <label className="block text-sm font-medium sm:col-span-2">
          Catatan (boleh dikosongkan)
          <input
            name="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`mt-1 ${inputClass}`}
          />
        </label>
      </div>

      <div className="space-y-3">
        {rows.map((row, index) => {
          const product = productOf(row.productId);
          const preview = rowPreview(row);
          return (
            <div key={row.key} className="space-y-3 rounded-xl bg-white p-4 shadow">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Barang {index + 1}</p>
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    className="h-10 rounded border px-3 text-sm text-red-700"
                  >
                    Hapus baris
                  </button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  Barang
                  <select
                    value={row.productId}
                    onChange={(e) =>
                      update(row.key, {
                        productId: e.target.value,
                        unitId: productOf(e.target.value)?.units[0]?.id ?? "",
                      })
                    }
                    className={`mt-1 ${inputClass}`}
                  >
                    <option value="" disabled>
                      Pilih barang
                    </option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Satuan beli
                  <select
                    value={row.unitId}
                    onChange={(e) => update(row.key, { unitId: e.target.value })}
                    disabled={!product}
                    className={`mt-1 ${inputClass}`}
                  >
                    {!product && <option value="">Pilih barang dulu</option>}
                    {product?.units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Jumlah
                  <input
                    value={row.quantity}
                    onChange={(e) => update(row.key, { quantity: e.target.value })}
                    inputMode="decimal"
                    placeholder="Contoh: 2 atau 1.5"
                    className={`mt-1 ${inputClass}`}
                  />
                </label>
                <label className="block text-sm font-medium">
                  Harga per satuan beli (Rp)
                  <input
                    value={row.unitPrice}
                    onChange={(e) => update(row.key, { unitPrice: e.target.value })}
                    inputMode="numeric"
                    placeholder="Contoh: 300000"
                    className={`mt-1 ${inputClass}`}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="rounded bg-emerald-50 px-3 py-1 text-emerald-800">
                  {preview ?? "Pratinjau konversi muncul setelah jumlah diisi"}
                </span>
                <span className="font-medium">Subtotal: {formatRupiah(rowTotal(row))}</span>
              </div>
            </div>
          );
        })}

        <button type="button" onClick={addRow} className="h-12 w-full rounded border bg-white font-medium">
          + Tambah barang
        </button>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-white p-6 shadow">
        <p className="text-lg font-semibold">Total: {formatRupiah(grandTotal)}</p>
        <button
          type="submit"
          disabled={pending}
          className="h-12 rounded bg-emerald-600 px-8 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Menyimpan..." : "Simpan pembelian"}
        </button>
      </div>
    </form>
  );
}