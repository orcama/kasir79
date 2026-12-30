import Link from "next/link";
import { ReportChart } from "@/components/owner/report-chart";
import { MOVEMENT_LABELS, PAYMENT_LABELS, STOCK_STATUS_LABELS } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { addDays, daysBetween, jakartaToday, parseRange, type Period } from "@/lib/report";
import { requireRole } from "@/server/auth/guard";
import {
  getFinanceReport,
  getProductionReport,
  getSalesReport,
  getWarehouseReport,
} from "@/server/services/laporan-service";
import { EXPENSE_LABELS } from "@/lib/expenses";

const TABS = [
  ["penjualan", "Penjualan"],
  ["gudang", "Gudang"],
  ["produksi", "Produksi"],
  ["keuangan", "Keuangan"],
] as const;

const PER_LABEL: Record<Period, string> = { day: "hari", week: "minggu", month: "bulan" };

const STATUS_STYLE = {
  AVAILABLE: "bg-emerald-100 text-emerald-800",
  LOW: "bg-yellow-100 text-yellow-800",
  OUT: "bg-red-100 text-red-800",
} as const;

const fmtQty = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 3 });
const fmtDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("id-ID", { timeZone: "UTC", dateStyle: "long" });
const fmtDate = (d: Date) =>
  d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium" });
const fmtDateTime = (d: Date) =>
  d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });

function Card({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-white p-5 text-gray-900 shadow">
      <p className="text-sm text-gray-600">{label}</p>
      <p className="mt-2 text-2xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-white p-5 text-gray-900 shadow">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-6 text-center text-gray-500">{text}</p>;
}

const TH = "p-2 font-medium";
const TD = "p-2";

function SalesTab({ data, per }: { data: Awaited<ReturnType<typeof getSalesReport>>; per: Period }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card label="Pendapatan" value={formatRupiah(data.revenue)} />
        <Card label="Transaksi" value={`${data.count} transaksi`} />
        <Card label="Rata-rata per transaksi" value={formatRupiah(data.average)} />
        <Card label="Laba kotor (estimasi)" value={formatRupiah(data.grossProfit)} hint="Pendapatan dikurangi HPP" />
      </div>

      <Section title={`Penjualan per ${PER_LABEL[per]}`}>
        <ReportChart data={data.series} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Metode pembayaran">
          {data.byMethod.length === 0 ? (
            <Empty text="Belum ada pembayaran." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-gray-600">
                  <tr>
                    <th className={TH}>Metode</th>
                    <th className={`${TH} text-right`}>Transaksi</th>
                    <th className={`${TH} text-right`}>Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.byMethod.map((m) => (
                    <tr key={m.method}>
                      <td className={TD}>{PAYMENT_LABELS[m.method]}</td>
                      <td className={`${TD} text-right`}>{m.count}</td>
                      <td className={`${TD} text-right`}>{formatRupiah(m.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section title="Produk terlaris">
          {data.topProducts.length === 0 ? (
            <Empty text="Belum ada penjualan." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-gray-600">
                  <tr>
                    <th className={TH}>Produk</th>
                    <th className={`${TH} text-right`}>Porsi</th>
                    <th className={`${TH} text-right`}>Pendapatan</th>
                    <th className={`${TH} text-right`}>Laba kotor</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.topProducts.map((p) => (
                    <tr key={p.productId}>
                      <td className={TD}>{p.name}</td>
                      <td className={`${TD} text-right`}>{p.quantity}</td>
                      <td className={`${TD} text-right`}>{formatRupiah(p.revenue)}</td>
                      <td className={`${TD} text-right`}>{formatRupiah(p.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>

      <Section title="Produk terlaris per kategori">
        {data.topByCategory.length === 0 ? (
          <Empty text="Belum ada penjualan." />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {data.topByCategory.map((c) => (
              <div key={c.category}>
                <h3 className="mb-2 flex items-baseline justify-between border-b pb-2 font-semibold">
                  <span>{c.category}</span>
                  <span className="text-sm font-normal text-gray-500">{c.totalQuantity} porsi</span>
                </h3>
                <ol className="space-y-2 text-sm">
                  {c.products.map((p, i) => (
                    <li key={p.productId} className="flex items-center justify-between gap-3">
                      <span>
                        {i + 1}. {p.name}
                      </span>
                      <span className="text-right">
                        {p.quantity} porsi · {formatRupiah(p.revenue)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </Section>

      <p className="text-sm text-gray-600">
        Transaksi dibatalkan pada periode ini: {data.voidedCount} ({formatRupiah(data.voidedAmount)}). Tidak
        dihitung dalam pendapatan di atas.
      </p>
    </div>
  );
}

function WarehouseTab({ data }: { data: Awaited<ReturnType<typeof getWarehouseReport>> }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card label="Jumlah barang" value={`${data.itemCount} barang`} />
        <Card label="Stok menipis atau habis" value={`${data.lowStock.length} barang`} />
        <Card label="Pembelian" value={formatRupiah(data.purchaseTotal)} hint={`${data.purchaseCount} pembelian`} />
        <Card
          label="Catatan stok"
          value={`${data.movementsByType.reduce((sum, t) => sum + t.count, 0)} catatan`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Stok hampir habis">
          {data.lowStock.length === 0 ? (
            <Empty text="Semua stok masih aman." />
          ) : (
            <ul className="space-y-2 text-sm">
              {data.lowStock.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3">
                  <span>
                    {s.name}: {fmtQty(s.quantity)} {s.unitName} (min {fmtQty(s.minStock)})
                  </span>
                  <span className={`rounded px-2 py-1 text-xs font-semibold ${STATUS_STYLE[s.status]}`}>
                    {STOCK_STATUS_LABELS[s.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Catatan stok menurut jenis">
          {data.movementsByType.length === 0 ? (
            <Empty text="Belum ada catatan stok pada periode ini." />
          ) : (
            <ul className="divide-y text-sm">
              {data.movementsByType.map((t) => (
                <li key={t.type} className="flex justify-between py-2">
                  <span>{MOVEMENT_LABELS[t.type]}</span>
                  <span className="font-medium">{t.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Bahan terbuang">
          {data.waste.length === 0 ? (
            <Empty text="Tidak ada bahan terbuang pada periode ini." />
          ) : (
            <ul className="divide-y text-sm">
              {data.waste.map((w) => (
                <li key={w.productId} className="flex justify-between py-2">
                  <span>{w.name}</span>
                  <span className="font-medium">
                    {fmtQty(w.quantity)} {w.unitName} ({w.count}x)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Pembelian terbaru">
          {data.purchases.length === 0 ? (
            <Empty text="Belum ada pembelian pada periode ini." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-gray-600">
                  <tr>
                    <th className={TH}>Tanggal</th>
                    <th className={TH}>Pemasok</th>
                    <th className={`${TH} text-right`}>Barang</th>
                    <th className={`${TH} text-right`}>Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.purchases.map((p) => (
                    <tr key={p.id}>
                      <td className={TD}>{fmtDate(p.date)}</td>
                      <td className={TD}>{p.supplierName}</td>
                      <td className={`${TD} text-right`}>{p.itemCount}</td>
                      <td className={`${TD} text-right`}>{formatRupiah(p.totalCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}

function ProductionTab({ data }: { data: Awaited<ReturnType<typeof getProductionReport>> }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card label="Jumlah pengolahan" value={`${data.batchCount} kali`} />
        <Card label="Biaya bahan terpakai" value={formatRupiah(data.totalCost)} />
      </div>

      <Section title="Ringkasan per bahan">
        {data.pairs.length === 0 ? (
          <Empty text="Belum ada pengolahan pada periode ini." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-gray-600">
                <tr>
                  <th className={TH}>Bahan → Hasil</th>
                  <th className={`${TH} text-right`}>Kali</th>
                  <th className={`${TH} text-right`}>Bahan dipakai</th>
                  <th className={`${TH} text-right`}>Hasil</th>
                  <th className={`${TH} text-right`}>Susut</th>
                  <th className={`${TH} text-right`}>Biaya bahan</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.pairs.map((p) => (
                  <tr key={p.key}>
                    <td className={TD}>
                      {p.inputName} → {p.outputName}
                    </td>
                    <td className={`${TD} text-right`}>{p.batches}</td>
                    <td className={`${TD} text-right`}>
                      {fmtQty(p.inputQty)} {p.unitName}
                    </td>
                    <td className={`${TD} text-right`}>
                      {fmtQty(p.outputQty)} {p.unitName}
                    </td>
                    <td className={`${TD} text-right`}>
                      {fmtQty(p.wasteQty)} {p.unitName} ({p.wastePct}%)
                    </td>
                    <td className={`${TD} text-right`}>{formatRupiah(p.inputCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Pengolahan terbaru">
        {data.batches.length === 0 ? (
          <Empty text="Belum ada pengolahan pada periode ini." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-gray-600">
                <tr>
                  <th className={TH}>Waktu</th>
                  <th className={TH}>Bahan → Hasil</th>
                  <th className={`${TH} text-right`}>Bahan</th>
                  <th className={`${TH} text-right`}>Hasil</th>
                  <th className={`${TH} text-right`}>Susut</th>
                  <th className={TH}>Oleh</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.batches.map((b) => (
                  <tr key={b.id}>
                    <td className={TD}>{fmtDateTime(b.createdAt)}</td>
                    <td className={TD}>
                      {b.inputName} → {b.outputName}
                    </td>
                    <td className={`${TD} text-right`}>
                      {fmtQty(b.inputQty)} {b.unitName}
                    </td>
                    <td className={`${TD} text-right`}>
                      {fmtQty(b.outputQty)} {b.unitName}
                    </td>
                    <td className={`${TD} text-right`}>
                      {fmtQty(b.wasteQty)} {b.unitName}
                    </td>
                    <td className={TD}>{b.userName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}

function FinanceTab({ data }: { data: Awaited<ReturnType<typeof getFinanceReport>> }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card label="Pendapatan" value={formatRupiah(data.revenue)} hint={`${data.transactionCount} transaksi`} />
        <Card label="HPP barang terjual" value={formatRupiah(data.cost)} />
        <Card label="Laba kotor (estimasi)" value={formatRupiah(data.grossProfit)} />
        <Card label="Margin laba kotor" value={`${data.marginPct}%`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card label="Biaya operasional" value={formatRupiah(data.operatingExpenses)} hint={`${data.expenseCount} catatan`} />
        <Card label="Laba bersih (estimasi)" value={formatRupiah(data.netProfit)} hint="Laba kotor dikurangi biaya operasional" />
        <Card label="Margin laba bersih" value={`${data.netMarginPct}%`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card label="Pembelian barang" value={formatRupiah(data.purchases)} hint={`${data.purchaseCount} pembelian`} />
        <Card label="Transaksi dibatalkan" value={formatRupiah(data.voidedAmount)} hint={`${data.voidedCount} transaksi`} />
      </div>

      <Section title="Biaya operasional per jenis">
        {data.expensesByCategory.length === 0 ? (
          <Empty text="Belum ada biaya operasional pada periode ini." />
        ) : (
          <ul className="divide-y text-sm">
            {data.expensesByCategory.map((c) => (
              <li key={c.category} className="flex justify-between py-2">
                <span>
                  {EXPENSE_LABELS[c.category]} <span className="text-gray-500">({c.count} catatan)</span>
                </span>
                <span className="font-medium">{formatRupiah(c.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Cara membaca laporan ini">
        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
          <li>Laba kotor adalah pendapatan dikurangi HPP yang tercatat saat barang terjual (estimasi).</li>
          <li>Laba bersih adalah laba kotor dikurangi biaya operasional yang tanggalnya masuk periode ini. Biaya yang dibatalkan tidak dihitung.</li>
          <li>Pembelian adalah uang yang dikeluarkan untuk stok. Ini bukan biaya, karena stok baru menjadi biaya saat terjual.</li>
          <li>Laba bersih bisa bernilai minus bila biaya operasional lebih besar dari laba kotor.</li>
        </ul>
      </Section>
    </div>
  );
}

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; per?: string; tab?: string }>;
}) {
  await requireRole("OWNER");
  const sp = await searchParams;
  const { from, to, per, notice } = parseRange(sp);
  const tab = TABS.find(([key]) => key === sp.tab)?.[0] ?? "penjualan";
  const today = jakartaToday();

  const href = (over: Record<string, string>) =>
    `/owner/laporan?${new URLSearchParams({ tab, from, to, per, ...over }).toString()}`;

  const quick = [
    { label: "Hari ini", from: today, to: today },
    { label: "7 hari", from: addDays(today, -6), to: today },
    { label: "30 hari", from: addDays(today, -29), to: today },
    { label: "Bulan ini", from: `${today.slice(0, 8)}01`, to: today },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Laporan</h1>
        <p className="mt-1 text-sm text-gray-600">
          Periode {fmtDay(from)} sampai {fmtDay(to)} ({daysBetween(from, to)} hari)
        </p>
      </div>

      {notice && (
        <p role="alert" className="rounded bg-yellow-50 p-3 text-sm text-yellow-900">
          {notice}
        </p>
      )}

      <nav className="flex flex-wrap gap-2" aria-label="Jenis laporan">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={href({ tab: key })}
            aria-current={tab === key ? "page" : undefined}
            className={`flex h-11 items-center rounded-full border px-5 text-sm font-medium ${
              tab === key ? "border-emerald-600 bg-emerald-600 text-white" : "bg-white text-gray-900"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <form action="/owner/laporan" className="flex flex-wrap items-end gap-3 rounded-xl bg-white p-4 text-gray-900 shadow">
        <input type="hidden" name="tab" value={tab} />
        <label className="text-sm font-medium">
          Dari
          <input type="date" name="from" defaultValue={from} className="mt-1 block h-11 rounded border border-gray-300 bg-white px-3" />
        </label>
        <label className="text-sm font-medium">
          Sampai
          <input type="date" name="to" defaultValue={to} className="mt-1 block h-11 rounded border border-gray-300 bg-white px-3" />
        </label>
        {tab === "penjualan" ? (
          <label className="text-sm font-medium">
            Kelompokkan per
            <select name="per" defaultValue={per} className="mt-1 block h-11 rounded border border-gray-300 bg-white px-3">
              <option value="day">Hari</option>
              <option value="week">Minggu</option>
              <option value="month">Bulan</option>
            </select>
          </label>
        ) : (
          <input type="hidden" name="per" value={per} />
        )}
        <button className="h-11 rounded bg-emerald-600 px-5 font-semibold text-white">Terapkan</button>
        <div className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <Link key={q.label} href={href({ from: q.from, to: q.to })} className="flex h-11 items-center rounded border px-4 text-sm">
              {q.label}
            </Link>
          ))}
        </div>
      </form>

      {tab === "penjualan" && <SalesTab data={await getSalesReport(from, to, per)} per={per} />}
      {tab === "gudang" && <WarehouseTab data={await getWarehouseReport(from, to)} />}
      {tab === "produksi" && <ProductionTab data={await getProductionReport(from, to)} />}
      {tab === "keuangan" && <FinanceTab data={await getFinanceReport(from, to)} />}
    </div>
  );
}