import Link from "next/link";
import { requireRole } from "@/server/auth/guard";
import { listOpnames } from "@/server/services/opname-service";

export default async function CekStokPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const { ok } = await searchParams;
  const opnames = await listOpnames();

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Cek Stok</h1>
        <Link href="/gudang/cek-stok/baru" className="rounded bg-emerald-600 px-5 py-3 font-semibold text-white">
          Mulai Cek Stok
        </Link>
      </div>

      {ok && (
        <p role="status" className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">
          Cek stok berhasil disimpan. Selisih sudah dicatat di Riwayat Stok.
        </p>
      )}

      {opnames.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow">
          Belum ada cek stok. Klik &quot;Mulai Cek Stok&quot; untuk memulai.
        </p>
      ) : (
        opnames.map((o) => {
          const adjusted = o.items.filter((i) => !i.difference.isZero()).length;
          return (
            <div key={o.id} className="space-y-3 rounded-xl bg-white p-5 text-gray-900 shadow">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {o.createdAt.toLocaleString("id-ID", {
                    timeZone: "Asia/Jakarta",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
                <p className="text-sm text-gray-600">
                  Oleh {o.createdBy.name} · {o.items.length} barang dihitung · {adjusted} disesuaikan
                </p>
              </div>
              {o.note && <p className="text-sm text-gray-600">Catatan: {o.note}</p>}
              <ul className="space-y-1 text-sm">
                {o.items.map((i) => {
                  const diff = i.difference;
                  return (
                    <li key={i.id}>
                      <span className="font-medium">{i.product.name}</span>: sistem {i.systemQty.toString()}, aktual{" "}
                      {i.actualQty.toString()} {i.product.baseUnit.name} ·{" "}
                      {diff.isZero() ? (
                        <span className="text-emerald-700">Sesuai</span>
                      ) : (
                        <span className={diff.gt(0) ? "text-blue-700" : "text-red-700"}>
                          {diff.gt(0) ? "+" : ""}
                          {diff.toString()} ({diff.gt(0) ? "lebih" : "kurang"})
                          {i.reason ? ` · ${i.reason}` : ""}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })
      )}
    </div>
  );
}