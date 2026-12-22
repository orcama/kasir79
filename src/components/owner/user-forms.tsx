"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import {
  createUserAction,
  resetPasswordAction,
  updateUserAction,
} from "@/app/(app)/owner/pengguna/actions";
import { ROLE_LABELS } from "@/lib/labels";
import type { UserFormState } from "@/lib/validators/user";

const INPUT = "mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900";
const ROLE_OPTIONS = ["ADMIN_GUDANG", "KASIR", "OWNER"] as const;

type Role = (typeof ROLE_OPTIONS)[number];
type Flags = { canEditRecipes: boolean; canVoidSales: boolean; canViewHistory: boolean };

function Message({ state }: { state: UserFormState }) {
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

function FieldError({ state, name }: { state: UserFormState; name: string }) {
  const message = state?.fieldErrors?.[name]?.[0];
  return message ? <span className="mt-1 block text-sm text-red-700">{message}</span> : null;
}

function Permissions({ defaults }: { defaults: Flags }) {
  const items: Array<[keyof Flags, string]> = [
    ["canEditRecipes", "Boleh mengubah resep"],
    ["canVoidSales", "Boleh membatalkan transaksi"],
    ["canViewHistory", "Boleh melihat riwayat transaksi"],
  ];
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Izin tambahan</legend>
      {items.map(([name, label]) => (
        <label key={name} className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" name={name} defaultChecked={defaults[name]} className="h-5 w-5" />
          {label}
        </label>
      ))}
      <p className="text-xs text-gray-500">Pemilik selalu punya semua izin, jadi pilihan ini diabaikan untuk Pemilik.</p>
    </fieldset>
  );
}

// Dikirim lewat onSubmit supaya isian tidak terhapus saat ada kesalahan.
function submitWith(action: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
}

export function CreateUserForm() {
  const [state, action, pending] = useActionState(createUserAction, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} onSubmit={submitWith(action)} className="space-y-4">
      <Message state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Nama
          <input name="name" required className={INPUT} />
          <FieldError state={state} name="name" />
        </label>
        <label className="block text-sm font-medium">
          Username
          <input name="username" required autoCapitalize="none" className={INPUT} />
          <FieldError state={state} name="username" />
        </label>
        <label className="block text-sm font-medium">
          Email
          <input name="email" type="email" required className={INPUT} />
          <FieldError state={state} name="email" />
        </label>
        <label className="block text-sm font-medium">
          Peran
          <select name="role" defaultValue="KASIR" className={INPUT}>
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
          <FieldError state={state} name="role" />
        </label>
        <label className="block text-sm font-medium sm:col-span-2">
          Password awal (minimal 8 karakter)
          <input name="password" type="password" required autoComplete="new-password" className={INPUT} />
          <FieldError state={state} name="password" />
        </label>
      </div>
      <Permissions defaults={{ canEditRecipes: false, canVoidSales: false, canViewHistory: false }} />
      <button disabled={pending} className="h-12 rounded bg-emerald-600 px-6 font-semibold text-white disabled:opacity-50">
        {pending ? "Menyimpan..." : "Tambah pengguna"}
      </button>
    </form>
  );
}

export function EditUserForm({
  user,
  isSelf,
}: {
  user: { id: string; name: string; role: Role; isActive: boolean } & Flags;
  isSelf: boolean;
}) {
  const [state, action, pending] = useActionState(updateUserAction, null);

  return (
    <form onSubmit={submitWith(action)} className="space-y-4">
      <Message state={state} />
      <input type="hidden" name="id" value={user.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Nama
          <input name="name" defaultValue={user.name} required className={INPUT} />
          <FieldError state={state} name="name" />
        </label>
        <div className="text-sm font-medium">
          Peran
          {isSelf ? (
            <>
              <input type="hidden" name="role" value={user.role} />
              <p className="mt-1 flex h-12 items-center rounded border bg-gray-50 px-3 font-normal text-gray-700">
                {ROLE_LABELS[user.role]} (tidak bisa diubah sendiri)
              </p>
            </>
          ) : (
            <select name="role" defaultValue={user.role} className={INPUT}>
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {isSelf ? (
        <input type="hidden" name="isActive" value="on" />
      ) : (
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" name="isActive" defaultChecked={user.isActive} className="h-5 w-5" />
          Akun aktif (bisa masuk)
        </label>
      )}

      <Permissions defaults={user} />
      <button disabled={pending} className="h-12 rounded bg-emerald-600 px-6 font-semibold text-white disabled:opacity-50">
        {pending ? "Menyimpan..." : "Simpan perubahan"}
      </button>
    </form>
  );
}

export function ResetPasswordForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} onSubmit={submitWith(action)} className="space-y-3">
      <Message state={state} />
      <input type="hidden" name="id" value={userId} />
      <label className="block text-sm font-medium">
        Password baru (minimal 8 karakter)
        <input name="password" type="password" required autoComplete="new-password" className={INPUT} />
        <FieldError state={state} name="password" />
      </label>
      <button disabled={pending} className="h-12 rounded border px-6 font-semibold disabled:opacity-50">
        {pending ? "Menyimpan..." : "Ganti password"}
      </button>
    </form>
  );
}