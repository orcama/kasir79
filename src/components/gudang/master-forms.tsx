"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import {
  deleteCategoryAction,
  deleteSupplierAction,
  deleteUnitAction,
  saveCategoryAction,
  saveSupplierAction,
  saveUnitAction,
} from "@/app/(app)/gudang/data-master/actions";
import type { MasterFormState } from "@/lib/validators/master";

const INPUT = "mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";
const SAVE = "h-12 rounded bg-emerald-600 px-6 font-semibold text-white disabled:opacity-50";

function Message({ state }: { state: MasterFormState }) {
  if (!state) return null;
  return (
    <p
      role="alert"
      className={`rounded p-3 text-sm ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}
    >
      {state.message}
    </p>
  );
}

function FieldError({ state, name }: { state: MasterFormState; name: string }) {
  const message = state?.fieldErrors?.[name]?.[0];
  return message ? <span className="mt-1 block text-sm text-red-700">{message}</span> : null;
}

// Dikirim lewat onSubmit supaya isian tidak terhapus saat ada kesalahan.
function submitWith(action: (fd: FormData) => void, confirmText?: string) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (confirmText && !window.confirm(confirmText)) return;
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
}

function useResetOnSuccess(state: MasterFormState, enabled: boolean) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (enabled && state?.ok) ref.current?.reset();
  }, [state, enabled]);
  return ref;
}

export function SupplierForm({
  supplier,
}: {
  supplier?: { id: string; name: string; phone: string | null; isActive: boolean };
}) {
  const [state, action, pending] = useActionState(saveSupplierAction, null);
  const ref = useResetOnSuccess(state, !supplier);

  return (
    <form ref={ref} onSubmit={submitWith(action)} className="space-y-4">
      <Message state={state} />
      {supplier && <input type="hidden" name="id" value={supplier.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Nama pemasok
          <input name="name" defaultValue={supplier?.name} required className={INPUT} />
          <FieldError state={state} name="name" />
        </label>
        <label className="block text-sm font-medium">
          Nomor telepon (boleh dikosongkan)
          <input name="phone" defaultValue={supplier?.phone ?? ""} inputMode="tel" className={INPUT} />
          <FieldError state={state} name="phone" />
        </label>
      </div>
      {supplier ? (
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" name="isActive" defaultChecked={supplier.isActive} className="h-5 w-5" />
          Pemasok aktif (muncul di pilihan Pembelian)
        </label>
      ) : (
        <input type="hidden" name="isActive" value="on" />
      )}
      <button disabled={pending} className={SAVE}>
        {pending ? "Menyimpan..." : supplier ? "Simpan perubahan" : "Tambah pemasok"}
      </button>
    </form>
  );
}

export function UnitForm({ unit }: { unit?: { id: string; name: string; symbol: string } }) {
  const [state, action, pending] = useActionState(saveUnitAction, null);
  const ref = useResetOnSuccess(state, !unit);

  return (
    <form ref={ref} onSubmit={submitWith(action)} className="space-y-4">
      <Message state={state} />
      {unit && <input type="hidden" name="id" value={unit.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Nama satuan
          <input name="name" defaultValue={unit?.name} required placeholder="Contoh: Ikat" className={INPUT} />
          <FieldError state={state} name="name" />
        </label>
        <label className="block text-sm font-medium">
          Simbol
          <input name="symbol" defaultValue={unit?.symbol} required placeholder="Contoh: ikt" className={INPUT} />
          <FieldError state={state} name="symbol" />
        </label>
      </div>
      <button disabled={pending} className={SAVE}>
        {pending ? "Menyimpan..." : unit ? "Simpan perubahan" : "Tambah satuan"}
      </button>
    </form>
  );
}

export function CategoryForm({ category }: { category?: { id: string; name: string } }) {
  const [state, action, pending] = useActionState(saveCategoryAction, null);
  const ref = useResetOnSuccess(state, !category);

  return (
    <form ref={ref} onSubmit={submitWith(action)} className="space-y-4">
      <Message state={state} />
      {category && <input type="hidden" name="id" value={category.id} />}
      <label className="block text-sm font-medium">
        Nama kategori
        <input name="name" defaultValue={category?.name} required placeholder="Contoh: Bumbu" className={INPUT} />
        <FieldError state={state} name="name" />
      </label>
      <button disabled={pending} className={SAVE}>
        {pending ? "Menyimpan..." : category ? "Simpan perubahan" : "Tambah kategori"}
      </button>
    </form>
  );
}

const DELETE_ACTIONS = {
  supplier: deleteSupplierAction,
  unit: deleteUnitAction,
  category: deleteCategoryAction,
} as const;

export function DeleteForm({
  kind,
  id,
  name,
}: {
  kind: keyof typeof DELETE_ACTIONS;
  id: string;
  name: string;
}) {
  const [state, action, pending] = useActionState(DELETE_ACTIONS[kind], null);

  return (
    <form
      onSubmit={submitWith(action, `Hapus ${name} secara permanen? Tindakan ini tidak bisa dibatalkan.`)}
      className="space-y-3"
    >
      <Message state={state} />
      <input type="hidden" name="id" value={id} />
      <button disabled={pending} className="h-12 rounded border border-red-300 px-6 font-semibold text-red-700 disabled:opacity-50">
        {pending ? "Menghapus..." : "Hapus permanen"}
      </button>
    </form>
  );
}