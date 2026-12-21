import { ProductionForm } from "@/components/gudang/production-form";
import { formatRupiah } from "@/lib/money";
import { requireRole } from "@/server/auth/guard";
import { listProductions } from "@/server/services/production-service";
import { listStock } from "@/server/services/stock-service";

export default async function PengolahanPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const { ok } = await searchParams;
  const [stock, batches] = await Promise.all([listStock(), listProductions()]);

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Pengolahan</h1>

      {ok && (
        <p role="status" className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">
          Pengolahan berhasil dicatat. Stok bahan dan hasil sudah diperbarui.
        </p>
      )}

      <ProductionForm
        products={stock.map((s) => ({
          id: s.id,
          name: s.name,
          unitName: s.unitName,
          quantity: s.quantity,
        }))}
        idempotencyKey={crypto.randomUUID()}
      />

      <div className="overflow-x-auto rounded-xl bg-white text-gray-900 shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Waktu</th>
              <th className="p-3">Pengolahan</th>
              <th className="p-3">Susut</th>
              <th className="p-3">Biaya bahan</th>
              <th className="p-3">Dicatat oleh</th>
            </tr>
          </thead>
          <tbody>
            {batches.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray-500">
                  Belum ada pengolahan yang dicatat.
                </td>
              </tr>
            ) : (
              batches.map((b) => (
                <tr key={b.id} className="border-b last:border-0">
                  <td className="p-3 whitespace-nowrap">
                    {b.createdAt.toLocaleString("id-ID", {
                      timeZone: "Asia/Jakarta",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </td>
                  <td className="p-3">
                    {b.inputProduct.name} {b.inputQty.toString()} {b.inputProduct.baseUnit.name} &rarr;{" "}
                    {b.outputProduct.name} {b.outputQty.toString()} {b.inputProduct.baseUnit.name}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {b.wasteQty.toString()} {b.inputProduct.baseUnit.name}
                  </td>
                  <td className="p-3 whitespace-nowrap">{formatRupiah(b.inputCost)}</td>
                  <td className="p-3">{b.createdBy.name}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}