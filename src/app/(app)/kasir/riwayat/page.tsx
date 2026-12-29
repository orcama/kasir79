import Link from "next/link";
import { redirect } from "next/navigation";
import { VoidSaleButton } from "@/components/kasir/void-sale-button";
import { PAYMENT_LABELS, SALE_STATUS_LABELS } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { formatItemName } from "@/lib/temperature";
import { requireRole } from "@/server/auth/guard";
import { canViewSalesHistory, listSales } from "@/server/services/sale-queries";
import { canVoidSales } from "@/server/services/sale-service";

export default async function RiwayatTransaksiPage() {
  const user = await requireRole("OWNER", "KASIR");
  if (!(await canViewSalesHistory(user.id))) redirect("/kasir");

  const [sales, canVoid] = await Promise.all([listSales(), canVoidSales(user.id)]);

  return (
    <div className="space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Riwayat Transaksi</h1>

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Waktu</th>
              <th className="p-3">No. struk</th>
              <th className="p-3">Pesanan</th>
              <th className="p-3">Total</th>
              <th className="p-3">Bayar</th>
              <th className="p-3">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {sales.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-gray-500">
                  Belum ada transaksi.
                </td>
              </tr>
            ) : (
              sales.map((s) => (
                <tr key={s.id} className="border-b align-top last:border-0">
                  <td className="p-3 whitespace-nowrap">
                    {s.createdAt.toLocaleString("id-ID", {
                      timeZone: "Asia/Jakarta",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                    <p className="text-xs text-gray-500">{s.createdBy.name}</p>
                  </td>
                  <td className="p-3 font-mono">{s.receiptNo}</td>
                  <td className="p-3">
                    {s.items
                      .map((i) => `${formatItemName(i.product.name, i.temperature)} x${i.quantity}`)
                      .join(", ")}
                  </td>
                  <td className="p-3 whitespace-nowrap">{formatRupiah(s.totalAmount)}</td>
                  <td className="p-3">{s.payment ? PAYMENT_LABELS[s.payment.method] : "-"}</td>
                  <td className="p-3">
                    {s.status === "VOIDED" ? (
                      <>
                        <span className="rounded bg-red-100 px-2 py-1 text-xs font-semibold text-red-800">
                          {SALE_STATUS_LABELS.VOIDED}
                        </span>
                        {s.voidReason && <p className="mt-1 text-xs text-gray-600">{s.voidReason}</p>}
                      </>
                    ) : (
                      <span className="rounded bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800">
                        {SALE_STATUS_LABELS.COMPLETED}
                      </span>
                    )}
                  </td>
                  <td className="space-y-2 p-3">
                    <Link
                      href={`/kasir/struk/${s.id}`}
                      target="_blank"
                      className="block text-emerald-700 underline"
                    >
                      Struk
                    </Link>
                    {canVoid && s.status === "COMPLETED" && (
                      <VoidSaleButton saleId={s.id} receiptNo={s.receiptNo} />
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}