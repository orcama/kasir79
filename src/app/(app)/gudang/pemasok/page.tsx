import { DeleteForm, SupplierForm } from "@/components/gudang/master-forms";
import { MasterTabs } from "@/components/gudang/master-tabs";
import { requireRole } from "@/server/auth/guard";
import { listSuppliers } from "@/server/services/master-service";

export default async function PemasokPage() {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const suppliers = await listSuppliers();

  return (
    <div className="space-y-6 text-gray-900">
      <h1 className="text-2xl font-semibold">Data Master</h1>
      <MasterTabs active="pemasok" />

      <details className="rounded-xl bg-white p-5 shadow">
        <summary className="cursor-pointer text-lg font-semibold">Tambah pemasok</summary>
        <div className="mt-4">
          <SupplierForm />
        </div>
      </details>

      {suppliers.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow">
          Belum ada pemasok. Pemasok juga otomatis tercatat saat Anda mengisi Pembelian.
        </p>
      ) : (
        <div className="space-y-3">
          {suppliers.map((s) => (
            <details key={s.id} className="rounded-xl bg-white p-5 shadow">
              <summary className="cursor-pointer">
                <span className="text-lg font-semibold">{s.name}</span>
                <span
                  className={`ml-3 rounded px-2 py-1 text-xs font-semibold ${
                    s.isActive ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                  }`}
                >
                  {s.isActive ? "Aktif" : "Nonaktif"}
                </span>
                <span className="mt-1 block text-sm text-gray-600">
                  {s.phone ?? "Tanpa nomor telepon"} · {s._count.purchases} pembelian
                </span>
              </summary>
              <div className="mt-5 grid gap-8 border-t pt-5 lg:grid-cols-2">
                <SupplierForm supplier={{ id: s.id, name: s.name, phone: s.phone, isActive: s.isActive }} />
                <div>
                  {s._count.purchases === 0 ? (
                    <DeleteForm kind="supplier" id={s.id} name={s.name} />
                  ) : (
                    <p className="text-sm text-gray-600">
                      Pemasok ini sudah dipakai di pembelian, jadi tidak bisa dihapus. Nonaktifkan saja bila tidak
                      dipakai lagi.
                    </p>
                  )}
                </div>
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}