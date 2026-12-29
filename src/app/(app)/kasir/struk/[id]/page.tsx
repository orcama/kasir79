import { notFound } from "next/navigation";
import { PrintControls } from "@/components/kasir/print-controls";
import { PAYMENT_LABELS } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { formatItemName } from "@/lib/temperature";
import { requireRole } from "@/server/auth/guard";
import { getReceipt } from "@/server/services/sale-queries";

export default async function StrukPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ print?: string }>;
}) {
  await requireRole("OWNER", "KASIR");
  const { id } = await params;
  const { print } = await searchParams;

  const receipt = await getReceipt(id);
  if (!receipt) notFound();

  return (
    <div className="p-4">
      <style>{`@media print { @page { size: 80mm auto; margin: 4mm; } }`}</style>
      <div className="mx-auto w-[302px] bg-white p-4 font-mono text-xs text-black">
        <p className="text-center text-sm font-bold">STRUK PEMBAYARAN</p>
        <p className="mt-2 text-center">{receipt.receiptNo}</p>
        <p className="text-center">
          {receipt.createdAt.toLocaleString("id-ID", {
            timeZone: "Asia/Jakarta",
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </p>
        <p className="text-center">Kasir: {receipt.cashierName}</p>

        {receipt.status === "VOIDED" && (
          <p className="mt-2 border border-black p-1 text-center font-bold">
            DIBATALKAN{receipt.voidReason ? `: ${receipt.voidReason}` : ""}
          </p>
        )}

        <hr className="my-2 border-dashed border-black" />
        {receipt.items.map((i) => (
          <div key={i.id} className="mb-1">
              <p>{formatItemName(i.name, i.temperature)}</p>
            <div className="flex justify-between">
              <span>
                {i.quantity} x {formatRupiah(i.unitPrice)}
              </span>
              <span>{formatRupiah(i.lineTotal)}</span>
            </div>
          </div>
        ))}
        <hr className="my-2 border-dashed border-black" />

        <div className="flex justify-between font-bold">
          <span>TOTAL</span>
          <span>{formatRupiah(receipt.totalAmount)}</span>
        </div>
        {receipt.payment && (
          <>
            <div className="flex justify-between">
              <span>{PAYMENT_LABELS[receipt.payment.method]}</span>
              <span>{formatRupiah(receipt.payment.amountReceived)}</span>
            </div>
            <div className="flex justify-between">
              <span>Kembalian</span>
              <span>{formatRupiah(receipt.payment.changeAmount)}</span>
            </div>
          </>
        )}
        <p className="mt-3 text-center">Terima kasih</p>
      </div>

      <div className="mx-auto w-[302px]">
        <PrintControls autoPrint={print === "1"} />
      </div>
    </div>
  );
}