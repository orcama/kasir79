import Link from "next/link";
import { formatRupiah } from "@/lib/money";
import { requireRole } from "@/server/auth/guard";
import { listPurchases } from "@/server/services/purchase-service";

export default async function PembelianPage() {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const purchases = await listPurchases();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Pembelian</h1>
        <Link href="/gudang/pembelian/baru" className="rounded bg-emerald-600 px-5 py-3 font-semibold text-white">
          Catat Pembelian
        </Link>
      </div>

      <div className="overflow-x-auto rounded-xl bg-white text-gray-900 shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Tanggal</th>
              <th className="p-3">Supplier</th>
              <th className="p-3">Barang</th>
              <th className="p-3">Total</th>
              <th className="p-3">Dicatat oleh</th>
            </tr>
          </thead>
          <tbody>
            {purchases.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray-500">
                  Belum ada pembelian. Klik &quot;Catat Pembelian&quot; untuk memulai.
                </td>
              </tr>
            ) : (
              purchases.map((p) => (
                <tr key={p.id} className="border-b align-top last:border-0">
                  <td className="p-3 whitespace-nowrap">
                    {p.date.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium" })}
                  </td>
                  <td className="p-3">{p.supplier.name}</td>
                  <td className="p-3">
                    <ul className="space-y-1">
                      {p.items.map((i) => (
                        <li key={i.id}>
                          {i.product.name}: {i.quantity.toString()} {i.unit.name}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="p-3 whitespace-nowrap">{formatRupiah(p.totalCost)}</td>
                  <td className="p-3">{p.createdBy.name}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}