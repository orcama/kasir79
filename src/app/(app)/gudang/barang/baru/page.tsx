import { ProductForm } from "@/components/gudang/product-form";
import { requireRole } from "@/server/auth/guard";
import { listFormOptions } from "@/server/services/product-service";

export default async function BarangBaruPage() {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");
  const { categories, units } = await listFormOptions();

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold">Tambah Barang</h1>
      <ProductForm
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        units={units.map((u) => ({ id: u.id, name: u.name }))}
        canSetSellingPrice={user.role === "OWNER"}
      />
    </div>
  );
}