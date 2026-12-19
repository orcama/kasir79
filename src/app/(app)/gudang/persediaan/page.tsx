import { STOCK_STATUS_LABELS, stockStatus } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { requireRole } from "@/server/auth/guard";
import { listStock } from "@/server/services/stock-service";

const STATUS_STYLE = {
  AVAILABLE: "bg-emerald-100 text-emerald-800",
  LOW: "bg-yellow-100 text-yellow-800",
  OUT: "bg-red-100 text-red-800",
} as const;

export default async function PersediaanPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const { q } = await searchParams;
  const rows = await listStock(q?.trim() || undefined);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Persediaan</h1>

      <form className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Cari nama atau kode barang"
          className="h-12 flex-1 rounded border border-gray-300 bg-white px-3 text-gray-900"
        />
        <button className="h-12 rounded border bg-white px-5">Cari</button>
      </form>

      <div className="overflow-x-auto rounded-xl bg-white text-gray-900 shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Nama</th>
              <th className="p-3">Kategori</th>
              <th className="p-3">Stok tersedia</th>
              <th className="p-3">Stok minimum</th>
              <th className="p-3">HPP rata-rata</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500">
                  Tidak ada barang yang cocok.
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const status = stockStatus(r.quantity, r.minStock);
                return (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="p-3">{r.name}</td>
                    <td className="p-3">{r.categoryName}</td>
                    <td className="p-3">
                      {r.quantity} {r.unitName}
                    </td>
                    <td className="p-3">
                      {r.minStock} {r.unitName}
                    </td>
                    <td className="p-3">
                      {formatRupiah(Math.round(r.avgCost))} / {r.unitName}
                    </td>
                    <td className="p-3">
                      <span className={`rounded px-2 py-1 text-xs font-semibold ${STATUS_STYLE[status]}`}>
                        {STATUS_STOCK_TEXT(status)}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function STATUS_STOCK_TEXT(status: keyof typeof STATUS_STYLE) {
  return STOCK_STATUS_LABELS[status];
}