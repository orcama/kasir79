"use client";

import Decimal from "decimal.js";
import { useActionState, useState } from "react";
import { createProductionAction } from "@/app/(app)/gudang/pengolahan/actions";
import { initialFormState } from "@/lib/form-state";

type ProductOpt = { id: string; name: string; unitName: string; quantity: number };

const inputClass = "mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";

function toDecimal(value: string): Decimal | null {
  if (value.trim() === "") return null;
  try {
    const d = new Decimal(value.trim());
    return d.gt(0) ? d : null;
  } catch {
    return null;
  }
}

export function ProductionForm({
  products,
  idempotencyKey,
}: {
  products: ProductOpt[];
  idempotencyKey: string;
}) {
  const [state, formAction, pending] = useActionState(createProductionAction, initialFormState);
  const [inputId, setInputId] = useState("");
  const [outputId, setOutputId] = useState("");
  const [inQty, setInQty] = useState("");
  const [outQty, setOutQty] = useState("");
  const [note, setNote] = useState("");

  const input = products.find((p) => p.id === inputId);
  const output = products.find((p) => p.id === outputId);
  // Hasil harus memakai satuan dasar yang sama dengan bahan.
  const outputOptions = input
    ? products.filter((p) => p.id !== input.id && p.unitName === input.unitName)
    : [];

  const inD = toDecimal(inQty);
  const outD = toDecimal(outQty);
  const waste = inD && outD ? inD.minus(outD) : null;

  let problem: string | null = null;
  if (input && inD && inD.gt(input.quantity)) {
    problem = `Stok ${input.name} tidak cukup. Tersedia ${input.quantity} ${input.unitName}.`;
  } else if (inD && outD && outD.gt(inD)) {
    problem = "Hasil tidak boleh lebih besar dari bahan yang dipakai.";
  }

  const err = (field: string) =>
    state.errors?.[field]?.[0] ? (
      <span className="mt-1 block text-sm text-red-700">{state.errors[field]![0]}</span>
    ) : null;

  return (
    <form action={formAction} className="space-y-4 rounded-xl bg-white p-6 text-gray-900 shadow">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <h2 className="text-lg font-semibold">Catat pengolahan</h2>

      {state.message && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <label className="block text-sm font-medium">
        Bahan yang diolah
        <select
          name="inputProductId"
          value={inputId}
          onChange={(e) => {
            const next = products.find((p) => p.id === e.target.value);
            setInputId(e.target.value);
            if (output && next && output.unitName !== next.unitName) setOutputId("");
            if (e.target.value === outputId) setOutputId("");
          }}
          className={inputClass}
        >
          <option value="" disabled>
            Pilih bahan
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} (stok {p.quantity} {p.unitName})
            </option>
          ))}
        </select>
        {err("inputProductId")}
      </label>

      <label className="block text-sm font-medium">
        Jumlah bahan dipakai{input ? ` (${input.unitName})` : ""}
        <input
          name="inputQty"
          value={inQty}
          onChange={(e) => setInQty(e.target.value)}
          inputMode="decimal"
          placeholder="Contoh: 10"
          className={inputClass}
        />
        {err("inputQty")}
      </label>

      <label className="block text-sm font-medium">
        Hasil olahan
        <select
          name="outputProductId"
          value={outputId}
          onChange={(e) => setOutputId(e.target.value)}
          disabled={!input}
          className={inputClass}
        >
          <option value="" disabled>
            {input ? "Pilih hasil" : "Pilih bahan dulu"}
          </option>
          {outputOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} (stok {p.quantity} {p.unitName})
            </option>
          ))}
        </select>
        {input && outputOptions.length === 0 && (
          <span className="mt-1 block text-sm text-gray-600">
            Belum ada barang lain dengan satuan dasar {input.unitName}. Tambahkan dulu di menu Barang.
          </span>
        )}
        {err("outputProductId")}
      </label>

      <label className="block text-sm font-medium">
        Jumlah hasil{output ? ` (${output.unitName})` : ""}
        <input
          name="outputQty"
          value={outQty}
          onChange={(e) => setOutQty(e.target.value)}
          inputMode="decimal"
          placeholder="Contoh: 8"
          className={inputClass}
        />
        {err("outputQty")}
      </label>

      <label className="block text-sm font-medium">
        Catatan (boleh dikosongkan)
        <input name="note" value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
      </label>

      {(problem || (input && output && inD && outD && waste)) && (
        <div
          className={`space-y-1 rounded p-3 text-sm ${problem ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-900"}`}
        >
          {problem ? (
            <p role="alert">{problem}</p>
          ) : (
            input &&
            output &&
            inD &&
            outD &&
            waste && (
              <>
                <p className="font-medium">
                  Susut: {waste.toString()} {input.unitName} (
                  {waste.div(inD).mul(100).toDecimalPlaces(1).toString()}%)
                </p>
                <p>
                  {input.name}: {input.quantity} &rarr; {new Decimal(input.quantity).minus(inD).toString()}{" "}
                  {input.unitName}
                </p>
                <p>
                  {output.name}: {output.quantity} &rarr; {new Decimal(output.quantity).plus(outD).toString()}{" "}
                  {output.unitName}
                </p>
              </>
            )
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        onClick={(e) => {
          if (problem) {
            e.preventDefault();
            return;
          }
          if (!window.confirm("Catat pengolahan ini? Stok bahan akan berkurang dan stok hasil bertambah.")) {
            e.preventDefault();
          }
        }}
        className="h-12 w-full rounded bg-emerald-600 font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Simpan pengolahan"}
      </button>
    </form>
  );
}