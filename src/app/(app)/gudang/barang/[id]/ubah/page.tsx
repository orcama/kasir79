import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductActiveForm, ProductDeleteForm, ProductEditForm } from "@/components/gudang/product-edit-form";
import { requireRole } from "@/server/auth/guard";
import { getProductForEdit, listFormOptions } from "@/server/services/product-service";

export default async function UbahBarangPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");
  const { id } = await params;

  const [found, { categories, units }] = await Promise.all([getProductForEdit(id), listFormOptions()]);
  if (!found) notFound();

  const { product, usage } = found;
  const canSetSellingPrice = user.role === "OWNER";
  const unitLocked = usage.hasHistory || usage.hasConversions;

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <Link href="/gudang/barang" className="text-sm text-emerald-700 underline">
          &larr; Kembali ke daftar barang
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Ubah Barang</h1>
        <p className="text-sm text-gray-600">
          {product.name} ({product.sku})
        </p>
      </div>

      <ProductEditForm
        product={{
          id: product.id,
          name: product.name,
          sku: product.sku,
          kind: product.kind,
          categoryId: product.categoryId,
          baseUnitId: product.baseUnitId,
          purchasePrice: product.purchasePrice,
          sellingPrice: canSetSellingPrice ? product.sellingPrice : null,
          minStock: product.minStock.toString(),
          offersTemperature: product.offersTemperature,
        }}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        units={units.map((u) => ({ id: u.id, name: u.name }))}
        canSetSellingPrice={canSetSellingPrice}
        identityLocked={usage.hasHistory}
        unitLocked={unitLocked}
        unitLockReason={usage.hasHistory ? "history" : usage.hasConversions ? "conversions" : null}
      />

      <ProductActiveForm id={product.id} name={product.name} isActive={product.isActive} />
      {usage.hasHistory ? (
        <p className="rounded-xl bg-white p-6 text-sm text-gray-600 shadow">
          Barang ini tidak bisa dihapus karena sudah punya riwayat. Gunakan Nonaktifkan agar riwayatnya tetap utuh.
        </p>
      ) : (
        <ProductDeleteForm id={product.id} name={product.name} hasConversions={usage.hasConversions} />
      )}
    </div>
  );
}