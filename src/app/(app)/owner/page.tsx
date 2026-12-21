import { SalesChart } from "@/components/owner/sales-chart";
import { MOVEMENT_LABELS, STOCK_STATUS_LABELS, stockStatus } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { requireRole } from "@/server/auth/guard";
import { getDashboard } from "@/server/services/report-service";

const STATUS_STYLE = {
  AVAILABLE: "bg-emerald-100 text-emerald-800",
  LOW: "bg-yellow-100 text-yellow-800",
  OUT: "bg-red-100 text-red-800",
} as const;

export default async function OwnerPage() {
  await requireRole("OWNER");
  const d = await getDashboard();

  const cards = [
    { label: "Pendapatan hari ini", value: formatRupiah(d.revenue) },
    { label: "Transaksi hari ini", value: `${d.transactionCount} transaksi` },
    { label: "Laba kotor hari ini (estimasi)", value: formatRupiah(d.grossProfit) },
    { label: "Dibatalkan hari ini", value: `${d.voidedCount} transaksi` },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl bg-white p-5 text-gray-900 shadow">
            <p className="text-sm text-gray-600">{c.label}</p>
            <p className="mt-2 text-2xl font-bold">{c.value}</p>
          </div>
        ))}
      </div>

      <SalesChart daily={d.daily} monthly={d.monthly} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl bg-white p-5 text-gray-900 shadow">
          <h2 className="mb-3 text-lg font-semibold">Produk terlaris (30 hari)</h2>
          {d.topProducts.length === 0 ? (
            <p className="py-6 text-center text-gray-500">Belum ada penjualan.</p>
          ) : (
            <ol className="space-y-2">
              {d.topProducts.map((p, i) => (
                <li key={p.productId} className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    {i + 1}. {p.name}
                  </span>
                  <span className="text-right">
                    {p.quantity} porsi · {formatRupiah(p.revenue)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="rounded-xl bg-white p-5 text-gray-900 shadow">
          <h2 className="mb-3 text-lg font-semibold">Stok hampir habis</h2>
          {d.lowStock.length === 0 ? (
            <p className="py-6 text-center text-gray-500">Semua stok masih aman.</p>
          ) : (
            <ul className="space-y-2">
              {d.lowStock.map((s) => {
                const status = stockStatus(s.quantity, s.minStock);
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                    <span>
                      {s.name}: {s.quantity} {s.unitName} (min {s.minStock})
                    </span>
                    <span className={`rounded px-2 py-1 text-xs font-semibold ${STATUS_STYLE[status]}`}>
                      {STOCK_STATUS_LABELS[status]}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-xl bg-white p-5 text-gray-900 shadow">
        <h2 className="mb-3 text-lg font-semibold">Aktivitas gudang terbaru</h2>
        {d.activity.length === 0 ? (
          <p className="py-6 text-center text-gray-500">Belum ada aktivitas gudang.</p>
        ) : (
          <ul className="divide-y text-sm">
            {d.activity.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <strong>{MOVEMENT_LABELS[a.type]}</strong>: {a.productName}{" "}
                  <span className={a.quantity >= 0 ? "text-emerald-700" : "text-red-700"}>
                    {a.quantity > 0 ? "+" : ""}
                    {a.quantity} {a.unitName}
                  </span>
                </span>
                <span className="text-gray-600">
                  {a.userName} ·{" "}
                  {a.createdAt.toLocaleString("id-ID", {
                    timeZone: "Asia/Jakarta",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}