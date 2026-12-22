import { DeleteForm, UnitForm } from "@/components/gudang/master-forms";
import { MasterTabs } from "@/components/gudang/master-tabs";
import { requireRole } from "@/server/auth/guard";
import { listUnits } from "@/server/services/master-service";

export default async function SatuanPage() {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const units = await listUnits();

  return (
    <div className="space-y-6 text-gray-900">
      <h1 className="text-2xl font-semibold">Data Master</h1>
      <MasterTabs active="satuan" />

      <details className="rounded-xl bg-white p-5 shadow">
        <summary className="cursor-pointer text-lg font-semibold">Tambah satuan</summary>
        <div className="mt-4">
          <UnitForm />
        </div>
      </details>

      <div className="space-y-3">
        {units.map((u) => (
          <details key={u.id} className="rounded-xl bg-white p-5 shadow">
            <summary className="cursor-pointer">
              <span className="text-lg font-semibold">{u.name}</span>
              <span className="ml-2 text-sm text-gray-500">({u.symbol})</span>
              <span className="mt-1 block text-sm text-gray-600">
                {u.usedCount > 0 ? `Dipakai di ${u.usedCount} catatan` : "Belum dipakai"}
              </span>
            </summary>
            <div className="mt-5 grid gap-8 border-t pt-5 lg:grid-cols-2">
              <UnitForm unit={{ id: u.id, name: u.name, symbol: u.symbol }} />
              <div>
                {u.usedCount === 0 ? (
                  <DeleteForm kind="unit" id={u.id} name={u.name} />
                ) : (
                  <p className="text-sm text-gray-600">
                    Satuan yang sudah dipakai tidak bisa dihapus, tetapi namanya boleh diganti.
                  </p>
                )}
              </div>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}