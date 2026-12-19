"use client";

import Decimal from "decimal.js";
import { useActionState, useState } from "react";
import { createOpnameAction } from "@/app/(app)/gudang/cek-stok/actions";
import { initialFormState } from "@/lib/form-state";

type ProductOpt = { id: string; name: string; sku: string; unitName: string; systemQty: number };
type Entry = { actual: string; reason: string };

const inputClass = "h-11 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";

function diffOf(product: ProductOpt, actual: string): Decimal | null {
  if (actual.trim() === "") return null;
  try {
    return new Decimal(actual.trim()).minus(product.systemQty);
  } catch {
    return null;
  }
}

export function OpnameForm({
  products,
  idempotencyKey,
}: {
  products: ProductOpt[];
  idempotencyKey: string;
}) {
  const [state, formAction, pending] = useActionState(createOpnameAction, initialFormState);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const setEntry = (id: string, patch: Partial<Entry>) =>
    setEntries((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? { actual: "", reason: "" }), ...patch },
    }));
    
  const counted = products.filter((p) => (entries[p.id]?.actual ?? "").trim() !== "");
  const itemsJson = JSON.stringify(
    counted.map((p) => ({
      productId: p.id,
      expectedQty: p.systemQty,
      actualQty: entries[p.id].actual.trim(),
      reason: entries[p.id].reason.trim(),
    })),
  );

  const visible = products.filter((p) =>
    `${p.name} ${p.sku}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  function beforeSubmit(e: React.MouseEvent<HTMLButtonElement>) {
    setLocalError(null);
    if (counted.length === 0) {
      e.preventDefault();
      setLocalError("Isi stok aktual untuk minimal satu barang.");
      return;
    }
    let adjusted = 0;
    for (const p of counted) {
      const diff = diffOf(p, entries[p.id].actual);
      if (!diff) {
        e.preventDefault();
        setLocalError(`Stok aktual ${p.name} harus berupa angka (pakai titik untuk desimal).`);
        return;
      }
      if (!diff.isZero()) {
        adjusted++;
        if (entries[p.id].reason.trim().length === 0) {
          e.preventDefault();
          setLocalError(`Isi alasan untuk ${p.name} karena ada selisih.`);
          return;
        }
      }
    }
    const ok = window.confirm(
      `Simpan cek stok? ${counted.length} barang dihitung, ${adjusted} barang akan disesuaikan stoknya.`,
    );
    if (!ok) e.preventDefault();
  }

  const message = localError ?? state.message;

  return (
    <form action={formAction} className="space-y-4 text-gray-900">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="items" value={itemsJson} />

      {message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {message}
        </p>
      )}

      <div className="flex flex-wrap gap-2 rounded-xl bg-white p-4 shadow">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama atau kode barang"
          className={`${inputClass} min-w-48 flex-1`}
        />
        <input
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Catatan (boleh dikosongkan)"
          className={`${inputClass} min-w-48 flex-1`}
        />
      </div>

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Barang</th>
              <th className="p-3">Stok sistem</th>
              <th className="p-3">Stok aktual</th>
              <th className="p-3">Selisih</th>
              <th className="p-3">Alasan</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray-500">
                  Tidak ada barang yang cocok.
                </td>
              </tr>
            ) : (
              visible.map((p) => {
                const entry = entries[p.id] ?? { actual: "", reason: "" };
                const diff = diffOf(p, entry.actual);
                return (
                  <tr key={p.id} className="border-b align-top last:border-0">
                    <td className="p-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="font-mono text-xs text-gray-500">{p.sku}</p>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {p.systemQty} {p.unitName}
                    </td>
                    <td className="p-3">
                      <input
                        value={entry.actual}
                        onChange={(e) => setEntry(p.id, { actual: e.target.value })}
                        inputMode="decimal"
                        placeholder={p.unitName}
                        aria-label={`Stok aktual ${p.name}`}
                        className={`${inputClass} w-32`}
                      />
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {diff === null ? (
                        <span className="text-gray-400">-</span>
                      ) : diff.isZero() ? (
                        <span className="font-medium text-emerald-700">Sesuai</span>
                      ) : diff.gt(0) ? (
                        <span className="font-medium text-blue-700">
                          +{diff.toString()} {p.unitName} (lebih)
                        </span>
                      ) : (
                        <span className="font-medium text-red-700">
                          {diff.toString()} {p.unitName} (kurang)
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      {diff && !diff.isZero() && (
                        <input
                          value={entry.reason}
                          onChange={(e) => setEntry(p.id, { reason: e.target.value })}
                          placeholder="Wajib diisi"
                          aria-label={`Alasan selisih ${p.name}`}
                          className={`${inputClass} min-w-48`}
                        />
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-white p-6 shadow">
        <p className="font-medium">{counted.length} barang sudah dihitung</p>
        <button
          type="submit"
          disabled={pending}
          onClick={beforeSubmit}
          className="h-12 rounded bg-emerald-600 px-8 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Menyimpan..." : "Simpan cek stok"}
        </button>
      </div>
    </form>
  );
}