import { CategoryForm, DeleteForm } from "@/components/gudang/master-forms";
import { MasterTabs } from "@/components/gudang/master-tabs";
import { requireRole } from "@/server/auth/guard";
import { listCategories } from "@/server/services/master-service";

export default async function KategoriPage() {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const categories = await listCategories();

  return (
    <div className="space-y-6 text-gray-900">
      <h1 className="text-2xl font-semibold">Data Master</h1>
      <MasterTabs active="kategori" />

      <details className="rounded-xl bg-white p-5 shadow">
        <summary className="cursor-pointer text-lg font-semibold">Tambah kategori</summary>
        <div className="mt-4">
          <CategoryForm />
        </div>
      </details>

      {categories.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow">Belum ada kategori.</p>
      ) : (
        <div className="space-y-3">
          {categories.map((c) => (
            <details key={c.id} className="rounded-xl bg-white p-5 shadow">
              <summary className="cursor-pointer">
                <span className="text-lg font-semibold">{c.name}</span>
                <span className="mt-1 block text-sm text-gray-600">
                  {c.productCount > 0 ? `${c.productCount} barang` : "Belum dipakai"}
                </span>
              </summary>
              <div className="mt-5 grid gap-8 border-t pt-5 lg:grid-cols-2">
                <CategoryForm category={{ id: c.id, name: c.name }} />
                <div>
                  {c.productCount === 0 ? (
                    <DeleteForm kind="category" id={c.id} name={c.name} />
                  ) : (
                    <p className="text-sm text-gray-600">
                      Pindahkan barang di kategori ini ke kategori lain lewat Ubah Barang, baru kategorinya bisa
                      dihapus.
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