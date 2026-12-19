import Link from "next/link";
import { MOVEMENT_LABELS } from "@/lib/labels";
import { requireRole } from "@/server/auth/guard";
import { listMovements, parseMovementType } from "@/server/services/stock-service";

type Params = { q?: string; type?: string; from?: string; to?: string; page?: string };

const REF_LABELS: Record<string, string> = { Purchase: "Pembelian" };

export default async function RiwayatPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const sp = await searchParams;
  const type = parseMovementType(sp.type);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const { total, rows, pageSize } = await listMovements({
    q: sp.q?.trim() || undefined,
    type,
    from: sp.from,
    to: sp.to,
    page,
  });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (sp.q) params.set("q", sp.q);
    if (type) params.set("type", type);
    if (sp.from) params.set("from", sp.from);
    if (sp.to) params.set("to", sp.to);
    params.set("page", String(p));
    return `/gudang/riwayat?${params.toString()}`;
  };

  const inputClass = "h-12 rounded border border-gray-300 bg-white px-3 text-gray-900";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Riwayat Stok</h1>

      <form className="flex flex-wrap items-end gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Cari nama barang" className={`${inputClass} flex-1 min-w-48`} />
        <select name="type" defaultValue={type ?? ""} className={inputClass}>
          <option value="">Semua jenis</option>
          {Object.entries(MOVEMENT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label className="text-sm">
          Dari
          <input name="from" type="date" defaultValue={sp.from} className={`${inputClass} block`} />
        </label>
        <label className="text-sm">
          Sampai
          <input name="to" type="date" defaultValue={sp.to} className={`${inputClass} block`} />
        </label>
        <button className="h-12 rounded border bg-white px-5">Terapkan</button>
      </form>

      <div className="overflow-x-auto rounded-xl bg-white text-gray-900 shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Waktu</th>
              <th className="p-3">Barang</th>
              <th className="p-3">Jenis</th>
              <th className="p-3">Jumlah</th>
              <th className="p-3">Keterangan</th>
              <th className="p-3">Oleh</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500">
                  Tidak ada riwayat yang cocok.
                </td>
              </tr>
            ) : (
              rows.map((m) => {
                const qty = Number(m.quantity);
                return (
                  <tr key={m.id} className="border-b last:border-0">
                    <td className="p-3 whitespace-nowrap">
                      {m.createdAt.toLocaleString("id-ID", {
                        timeZone: "Asia/Jakarta",
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="p-3">{m.product.name}</td>
                    <td className="p-3">{MOVEMENT_LABELS[m.type]}</td>
                    <td className={`p-3 whitespace-nowrap font-medium ${qty >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                      {qty > 0 ? "+" : ""}
                      {qty} {m.product.baseUnit.name}
                    </td>
                    <td className="p-3">{m.note ?? (m.refType ? (REF_LABELS[m.refType] ?? "-") : "-")}</td>
                    <td className="p-3">{m.createdBy.name}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span>
          Halaman {page} dari {totalPages} ({total} catatan)
        </span>
        <div className="flex gap-2">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="rounded border bg-white px-4 py-2">
              Sebelumnya
            </Link>
          )}
          {page < totalPages && (
            <Link href={pageHref(page + 1)} className="rounded border bg-white px-4 py-2">
              Berikutnya
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}