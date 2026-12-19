import Link from "next/link";
import { OpnameForm } from "@/components/gudang/opname-form";
import { requireRole } from "@/server/auth/guard";
import { listStock } from "@/server/services/stock-service";

export default async function CekStokBaruPage() {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const stock = await listStock();

  return (
    <div className="max-w-5xl space-y-4">
      <Link href="/gudang/cek-stok" className="text-sm text-emerald-700">
        &larr; Kembali ke riwayat cek stok
      </Link>
      <h1 className="text-2xl font-semibold">Mulai Cek Stok</h1>
      <p className="text-sm text-gray-600">
        Isi stok aktual hanya untuk barang yang sudah Anda hitung. Barang yang dikosongkan tidak diubah.
      </p>
      <OpnameForm
        products={stock.map((s) => ({
          id: s.id,
          name: s.name,
          sku: s.sku,
          unitName: s.unitName,
          systemQty: s.quantity,
        }))}
        idempotencyKey={crypto.randomUUID()}
      />
    </div>
  );
}