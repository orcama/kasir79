import Link from "next/link";
import { KIND_LABELS } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { productKinds } from "@/lib/validators/product";
import { requireRole } from "@/server/auth/guard";
import { listProducts } from "@/server/services/product-service";

export default async function BarangPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; kind?: string }>;
}) {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const { q, kind } = await searchParams;
  const validKind = productKinds.find((k) => k === kind);
  const products = await listProducts({ search: q?.trim() || undefined, kind: validKind });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Barang</h1>
        <Link href="/gudang/barang/baru" className="rounded bg-emerald-600 px-5 py-3 font-semibold text-white">
          Tambah Barang
        </Link>
      </div>

      <form className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Cari nama atau kode barang"
          className="h-12 flex-1 rounded border border-gray-300 bg-white px-3"
        />
        <select
          name="kind"
          defaultValue={validKind ?? ""}
          className="h-12 rounded border border-gray-300 bg-white px-3"
        >
          <option value="">Semua jenis</option>
          {productKinds.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </select>
        <button className="h-12 rounded border bg-white px-5">Cari</button>
      </form>

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Kode</th>
              <th className="p-3">Nama</th>
              <th className="p-3">Jenis</th>
              <th className="p-3">Satuan dasar</th>
              <th className="p-3">Harga beli</th>
              <th className="p-3">Stok minimum</th>
              <th className="p-3">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-gray-500">
                  Belum ada barang. Klik &quot;Tambah Barang&quot; untuk memulai.
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className={`border-b last:border-0 ${p.isActive ? "" : "text-gray-400"}`}>
                  <td className="p-3 font-mono">{p.sku}</td>
                  <td className="p-3">{p.name}</td>
                  <td className="p-3">{KIND_LABELS[p.kind]}</td>
                  <td className="p-3">{p.baseUnit.name}</td>
                  <td className="p-3">{formatRupiah(p.purchasePrice)}</td>
                  <td className="p-3">{p.minStock.toString()}</td>
                  <td className="p-3">{p.isActive ? "Aktif" : "Nonaktif"}</td>
                  <td className="space-x-4 p-3">
                    <Link href={`/gudang/barang/${p.id}/ubah`} className="text-emerald-700 underline">
                      Ubah
                    </Link>
                    <Link href={`/gudang/barang/${p.id}/konversi`} className="text-emerald-700 underline">
                      Konversi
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