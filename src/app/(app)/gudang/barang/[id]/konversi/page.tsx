import Link from "next/link";
import { notFound } from "next/navigation";
import { ConversionForm } from "@/components/gudang/conversion-form";
import { requireRole } from "@/server/auth/guard";
import { getProductWithConversions, listFormOptions } from "@/server/services/product-service";
import { removeConversionAction } from "./actions";

export default async function KonversiPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("OWNER", "ADMIN_GUDANG");
  const { id } = await params;

  const product = await getProductWithConversions(id);
  if (!product) notFound();
  const { units } = await listFormOptions();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href="/gudang/barang" className="text-sm text-emerald-700">
          &larr; Kembali ke daftar barang
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Konversi Satuan: {product.name}</h1>
        <p className="text-sm text-gray-600">
          Satuan dasar: <strong>{product.baseUnit.name}</strong>. Stok selalu disimpan dalam satuan ini.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="p-3">Aturan</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {product.conversions.length === 0 ? (
              <tr>
                <td colSpan={2} className="p-6 text-center text-gray-500">
                  Belum ada aturan. Tambahkan di bawah jika barang ini dibeli dalam satuan lain.
                </td>
              </tr>
            ) : (
              product.conversions.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="p-3">
                    1 {c.unit.name} = {c.factor.toString()} {product.baseUnit.name}
                  </td>
                  <td className="p-3 text-right">
                    <form action={removeConversionAction}>
                      <input type="hidden" name="conversionId" value={c.id} />
                      <input type="hidden" name="productId" value={product.id} />
                      <button className="h-10 rounded border px-4 text-red-700">Hapus</button>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConversionForm
        productId={product.id}
        units={units.filter((u) => u.id !== product.baseUnitId).map((u) => ({ id: u.id, name: u.name }))}
        baseUnitName={product.baseUnit.name}
      />
    </div>
  );
}