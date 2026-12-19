import { WasteForm } from "@/components/gudang/waste-form";
import { requireRole } from "@/server/auth/guard";
import { listStock } from "@/server/services/stock-service";
import { listWaste } from "@/server/services/waste-service";

export default async function TerbuangPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const { ok } = await searchParams;
  const [stock, waste] = await Promise.all([listStock(), listWaste()]);

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Bahan Terbuang</h1>

      {ok && (
        <p role="status" className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">
          Bahan terbuang berhasil dicatat. Stok sudah dikurangi.
        </p>
      )}

      <WasteForm
        products={stock.map((s) => ({
          id: s.id,
          name: s.name,
          unitName: s.unitName,
          quantity: s.quantity,
        }))}
      />

      <div className="overflow-x-auto rounded-xl bg-white text-gray-900 shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Waktu</th>
              <th className="p-3">Barang</th>
              <th className="p-3">Jumlah</th>
              <th className="p-3">Alasan</th>
              <th className="p-3">Dicatat oleh</th>
            </tr>
          </thead>
          <tbody>
            {waste.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray-500">
                  Belum ada bahan terbuang yang dicatat.
                </td>
              </tr>
            ) : (
              waste.map((w) => (
                <tr key={w.id} className="border-b last:border-0">
                  <td className="p-3 whitespace-nowrap">
                    {w.createdAt.toLocaleString("id-ID", {
                      timeZone: "Asia/Jakarta",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </td>
                  <td className="p-3">{w.product.name}</td>
                  <td className="p-3">
                    {w.quantity.abs().toString()} {w.product.baseUnit.name}
                  </td>
                  <td className="p-3">{w.note ?? "-"}</td>
                  <td className="p-3">{w.createdBy.name}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}