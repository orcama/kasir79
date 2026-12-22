import { CreateUserForm, EditUserForm, ResetPasswordForm } from "@/components/owner/user-forms";
import { ROLE_LABELS } from "@/lib/labels";
import { requireRole } from "@/server/auth/guard";
import { listUsers } from "@/server/services/user-service";

export default async function PenggunaPage() {
  const me = await requireRole("OWNER");
  const users = await listUsers();

  return (
    <div className="space-y-6 text-gray-900">
      <h1 className="text-2xl font-semibold">Pengguna</h1>

      <details className="rounded-xl bg-white p-5 shadow">
        <summary className="cursor-pointer text-lg font-semibold">Tambah pengguna</summary>
        <div className="mt-4">
          <CreateUserForm />
        </div>
      </details>

      <div className="space-y-3">
        {users.map((u) => {
          const permissions =
            u.role === "OWNER"
              ? ["Semua izin"]
              : [
                  u.canEditRecipes && "Ubah resep",
                  u.canVoidSales && "Batalkan transaksi",
                  u.canViewHistory && "Lihat riwayat",
                ].filter((p): p is string => Boolean(p));

          return (
            <details key={u.id} className="rounded-xl bg-white p-5 shadow">
              <summary className="cursor-pointer">
                <span className="text-lg font-semibold">{u.name}</span>
                {u.id === me.id && <span className="ml-2 text-sm text-gray-500">(Anda)</span>}
                <span
                  className={`ml-3 rounded px-2 py-1 text-xs font-semibold ${
                    u.isActive ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                  }`}
                >
                  {u.isActive ? "Aktif" : "Nonaktif"}
                </span>
                <span className="mt-1 block text-sm text-gray-600">
                  {u.username} · {u.email} · {ROLE_LABELS[u.role]}
                </span>
                <span className="mt-1 block text-sm text-gray-600">
                  Izin tambahan: {permissions.length > 0 ? permissions.join(", ") : "tidak ada"}
                </span>
              </summary>

              <div className="mt-5 grid gap-8 border-t pt-5 lg:grid-cols-2">
                <div>
                  <h2 className="mb-3 font-semibold">Ubah data dan izin</h2>
                  <EditUserForm user={u} isSelf={u.id === me.id} />
                </div>
                <div>
                  <h2 className="mb-3 font-semibold">Ganti password</h2>
                  <ResetPasswordForm userId={u.id} />
                </div>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}