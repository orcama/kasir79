"use client";

import Decimal from "decimal.js";
import { useActionState, useState } from "react";
import { saveRecipeAction } from "@/app/(app)/gudang/resep/actions";
import { initialFormState } from "@/lib/form-state";
import { formatRupiah } from "@/lib/money";
import { conversionPreview } from "@/lib/units";

type UnitOpt = { id: string; name: string; factor: string };
type IngredientOpt = { id: string; name: string; baseUnitName: string; avgCost: number; units: UnitOpt[] };
type RowInit = { ingredientId: string; unitId: string; quantity: string };
type Row = RowInit & { key: number };

const inputClass = "mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";

export function RecipeForm({
  productId,
  ingredients,
  initialRows,
  initialNote,
}: {
  productId: string;
  ingredients: IngredientOpt[];
  initialRows: RowInit[];
  initialNote: string;
}) {
  const [state, formAction, pending] = useActionState(saveRecipeAction, initialFormState);
  const [note, setNote] = useState(initialNote);
  const [rows, setRows] = useState<Row[]>(
    initialRows.length > 0
      ? initialRows.map((r, i) => ({ ...r, key: i + 1 }))
      : [{ key: 1, ingredientId: "", unitId: "", quantity: "" }],
  );
  const [nextKey, setNextKey] = useState(Math.max(initialRows.length, 1) + 1);

  const ingredientOf = (id: string) => ingredients.find((p) => p.id === id);
  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addRow = () => {
    setRows((rs) => [...rs, { key: nextKey, ingredientId: "", unitId: "", quantity: "" }]);
    setNextKey((k) => k + 1);
  };
  const removeRow = (key: number) =>
    setRows((rs) => (rs.length === 1 ? rs : rs.filter((r) => r.key !== key)));

  function baseOf(row: Row): Decimal | null {
    const unit = ingredientOf(row.ingredientId)?.units.find((u) => u.id === row.unitId);
    if (!unit || row.quantity.trim() === "") return null;
    try {
      const qty = new Decimal(row.quantity.trim());
      return qty.gt(0) ? qty.mul(unit.factor) : null;
    } catch {
      return null;
    }
  }

  function preview(row: Row): string | null {
    const ingredient = ingredientOf(row.ingredientId);
    const unit = ingredient?.units.find((u) => u.id === row.unitId);
    const base = baseOf(row);
    if (!ingredient || !unit || !base) return null;
    return conversionPreview(row.quantity.trim(), unit.name, base, ingredient.baseUnitName);
  }

  const estimatedCost = rows.reduce((sum, r) => {
    const base = baseOf(r);
    const ingredient = ingredientOf(r.ingredientId);
    return base && ingredient ? sum.plus(base.mul(ingredient.avgCost)) : sum;
  }, new Decimal(0));

  const itemsJson = JSON.stringify(
    rows.map((r) => ({ ingredientId: r.ingredientId, unitId: r.unitId, quantity: r.quantity.trim() })),
  );

  return (
    <form action={formAction} className="space-y-4 text-gray-900">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="items" value={itemsJson} />

      {state.message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      {rows.map((row, index) => {
        const ingredient = ingredientOf(row.ingredientId);
        const pv = preview(row);
        return (
          <div key={row.key} className="space-y-3 rounded-xl bg-white p-4 shadow">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Bahan {index + 1}</p>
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
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm font-medium">
                Bahan
                <select
                  value={row.ingredientId}
                  onChange={(e) =>
                    update(row.key, {
                      ingredientId: e.target.value,
                      unitId: ingredientOf(e.target.value)?.units[0]?.id ?? "",
                    })
                  }
                  className={inputClass}
                >
                  <option value="" disabled>
                    Pilih bahan
                  </option>
                  {ingredients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium">
                Jumlah per porsi
                <input
                  value={row.quantity}
                  onChange={(e) => update(row.key, { quantity: e.target.value })}
                  inputMode="decimal"
                  placeholder="Contoh: 150"
                  className={inputClass}
                />
              </label>
              <label className="block text-sm font-medium">
                Satuan
                <select
                  value={row.unitId}
                  onChange={(e) => update(row.key, { unitId: e.target.value })}
                  disabled={!ingredient}
                  className={inputClass}
                >
                  {!ingredient && <option value="">Pilih bahan dulu</option>}
                  {ingredient?.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="rounded bg-emerald-50 px-3 py-1 text-sm text-emerald-800">
              {pv ?? "Pratinjau konversi muncul setelah jumlah diisi"}
            </p>
          </div>
        );
      })}

      <button type="button" onClick={addRow} className="h-12 w-full rounded border bg-white font-medium">
        + Tambah bahan
      </button>

      <label className="block rounded-xl bg-white p-4 text-sm font-medium shadow">
        Catatan (boleh dikosongkan)
        <input name="note" value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-6 shadow">
        <p className="font-semibold">
          Perkiraan HPP per porsi: {formatRupiah(estimatedCost.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber())}
        </p>
        <button
          type="submit"
          disabled={pending}
          onClick={(e) => {
            if (!window.confirm("Simpan resep? Perubahan hanya berlaku untuk penjualan berikutnya.")) {
              e.preventDefault();
            }
          }}
          className="h-12 rounded bg-emerald-600 px-8 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Menyimpan..." : "Simpan resep"}
        </button>
      </div>
    </form>
  );
}