import Link from "next/link";
import { PurchaseForm } from "@/components/gudang/purchase-form";
import { requireRole } from "@/server/auth/guard";
import { listPurchaseFormData } from "@/server/services/purchase-service";

export default async function PembelianBaruPage() {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const { products, supplierNames } = await listPurchaseFormData();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(new Date());

  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/gudang/pembelian" className="text-sm text-emerald-700">
        &larr; Kembali ke daftar pembelian
      </Link>
      <h1 className="text-2xl font-semibold">Catat Pembelian</h1>
      <PurchaseForm
        products={products}
        supplierNames={supplierNames}
        defaultDate={today}
        idempotencyKey={crypto.randomUUID()}
      />
    </div>
  );
}