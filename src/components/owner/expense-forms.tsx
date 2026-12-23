"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import {
  createExpenseAction,
  updateExpenseAction,
  voidExpenseAction,
} from "@/app/(app)/owner/biaya/actions";
import { EXPENSE_CATEGORIES, EXPENSE_LABELS, type ExpenseCategoryName } from "@/lib/expenses";
import type { ExpenseFormState } from "@/lib/validators/expense";

const INPUT = "mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";
const SAVE = "h-12 rounded bg-emerald-600 px-6 font-semibold text-white disabled:opacity-50";

type Defaults = {
  date: string;
  category: ExpenseCategoryName;
  description: string;
  amount: string;
  note: string;
};

function Message({ state }: { state: ExpenseFormState }) {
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

function FieldError({ state, name }: { state: ExpenseFormState; name: string }) {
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

function Fields({ state, defaults }: { state: ExpenseFormState; defaults: Defaults }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-medium">
        Tanggal
        <input type="date" name="date" defaultValue={defaults.date} required className={INPUT} />
        <FieldError state={state} name="date" />
      </label>
      <label className="block text-sm font-medium">
        Jenis biaya
        <select name="category" defaultValue={defaults.category} className={INPUT}>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {EXPENSE_LABELS[c]}
            </option>
          ))}
        </select>
        <FieldError state={state} name="category" />
      </label>
      <label className="block text-sm font-medium sm:col-span-2">
        Keterangan
        <input name="description" defaultValue={defaults.description} required placeholder="Contoh: Sewa kios Desember" className={INPUT} />
        <FieldError state={state} name="description" />
      </label>
      <label className="block text-sm font-medium">
        Jumlah (Rp)
        <input name="amount" defaultValue={defaults.amount} inputMode="numeric" required placeholder="Contoh: 1.500.000" className={INPUT} />
        <FieldError state={state} name="amount" />
      </label>
      <label className="block text-sm font-medium">
        Catatan (boleh dikosongkan)
        <input name="note" defaultValue={defaults.note} className={INPUT} />
        <FieldError state={state} name="note" />
      </label>
    </div>
  );
}

export function CreateExpenseForm({ today, idempotencyKey }: { today: string; idempotencyKey: string }) {
  const [state, action, pending] = useActionState(createExpenseAction, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} onSubmit={submitWith(action)} className="space-y-4">
      <Message state={state} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <Fields state={state} defaults={{ date: today, category: "RENT", description: "", amount: "", note: "" }} />
      <button disabled={pending} className={SAVE}>
        {pending ? "Menyimpan..." : "Catat biaya"}
      </button>
    </form>
  );
}

export function EditExpenseForm({
  expense,
}: {
  expense: { id: string; date: string; category: ExpenseCategoryName; description: string; amount: number; note: string | null };
}) {
  const [state, action, pending] = useActionState(updateExpenseAction, null);

  return (
    <form onSubmit={submitWith(action)} className="space-y-4">
      <Message state={state} />
      <input type="hidden" name="id" value={expense.id} />
      <Fields
        state={state}
        defaults={{
          date: expense.date,
          category: expense.category,
          description: expense.description,
          amount: String(expense.amount),
          note: expense.note ?? "",
        }}
      />
      <button disabled={pending} className={SAVE}>
        {pending ? "Menyimpan..." : "Simpan perubahan"}
      </button>
    </form>
  );
}

export function VoidExpenseForm({ id, description }: { id: string; description: string }) {
  const [state, action, pending] = useActionState(voidExpenseAction, null);

  return (
    <form
      onSubmit={submitWith(action, `Batalkan biaya "${description}"? Catatan tetap terlihat tetapi tidak dihitung.`)}
      className="space-y-3"
    >
      <Message state={state} />
      <input type="hidden" name="id" value={id} />
      <label className="block text-sm font-medium">
        Alasan pembatalan
        <input name="reason" required placeholder="Contoh: Salah catat" className={INPUT} />
        <FieldError state={state} name="reason" />
      </label>
      <button disabled={pending} className="h-12 rounded border border-red-300 px-6 font-semibold text-red-700 disabled:opacity-50">
        {pending ? "Memproses..." : "Batalkan biaya"}
      </button>
    </form>
  );
}