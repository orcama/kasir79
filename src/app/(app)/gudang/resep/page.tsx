import Link from "next/link";
import { formatRupiah } from "@/lib/money";
import { requireRole } from "@/server/auth/guard";
import { canEditRecipes, listRecipeOverview } from "@/server/services/recipe-service";

export default async function ResepPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; dihapus?: string }>;
}) {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");
  const { ok, dihapus } = await searchParams;
  const [rows, canEdit] = await Promise.all([listRecipeOverview(), canEditRecipes(user.id)]);

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-semibold">Resep</h1>

      {ok && (
        <p role="status" className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">
          Resep berhasil disimpan. Perubahan berlaku untuk penjualan berikutnya.
        </p>
      )}

      {dihapus && (
        <p role="status" className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">
          Resep dihapus dan produknya disembunyikan dari menu kasir. Untuk menampilkannya lagi,
          aktifkan produk di menu Barang.
        </p>
      )}

      <div className="overflow-x-auto rounded-xl bg-white text-gray-900 shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Produk</th>
              <th className="p-3">Bahan</th>
              <th className="p-3">HPP per porsi</th>
              <th className="p-3">Bisa dibuat</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray-500">
                  Belum ada produk jadi. Tambahkan di menu Barang dengan jenis &quot;Produk jadi&quot;.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="p-3">
                    <p className="font-medium">{r.name}</p>
                    <p className="font-mono text-xs text-gray-500">{r.sku}</p>
                  </td>
                  <td className="p-3">
                    {r.itemCount === 0 ? (
                      <span className="rounded bg-red-100 px-2 py-1 text-xs font-semibold text-red-800">
                        Resep belum diisi
                      </span>
                    ) : (
                      `${r.itemCount} bahan`
                    )}
                  </td>
                  <td className="p-3">{r.itemCount === 0 ? "-" : formatRupiah(r.costPerServing)}</td>
                  <td className="p-3">{r.itemCount === 0 ? "-" : `${r.maxServings} porsi`}</td>
                  <td className="p-3 text-right">
                    <Link href={`/gudang/resep/${r.id}`} className="text-emerald-700 underline">
                      {canEdit ? "Atur resep" : "Lihat resep"}
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}