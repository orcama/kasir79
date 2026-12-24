import Link from "next/link";
import { notFound } from "next/navigation";
import { RecipeForm } from "@/components/gudang/recipe-form";
import { formatRupiah } from "@/lib/money";
import { requireRole } from "@/server/auth/guard";
import { canEditRecipes, getRecipeDetail, listIngredientOptions } from "@/server/services/recipe-service";
import { RecipeDeleteForm } from "@/components/gudang/recipe-delete-form";

export default async function ResepDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");
  const { productId } = await params;

  const detail = await getRecipeDetail(productId);
  if (!detail) notFound();
  const canEdit = await canEditRecipes(user.id);

  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/gudang/resep" className="text-sm text-emerald-700">
        &larr; Kembali ke daftar resep
      </Link>
      <h1 className="text-2xl font-semibold">Resep: {detail.product.name}</h1>
      <p className="text-sm text-gray-600">Kebutuhan bahan untuk 1 porsi.</p>

      {canEdit ? (
        <RecipeForm
          productId={detail.product.id}
          ingredients={await listIngredientOptions(detail.product.id)}
          initialRows={detail.items.map((i) => ({
            ingredientId: i.ingredientId,
            unitId: i.unitId,
            quantity: i.quantity,
          }))}
          initialNote={detail.note}
        />
      ) : (
        <>
          <p role="status" className="rounded bg-yellow-50 p-3 text-sm text-yellow-900">
            Anda hanya bisa melihat resep. Untuk mengubahnya, minta izin dari Pemilik.
          </p>
          <div className="overflow-x-auto rounded-xl bg-white text-gray-900 shadow">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50">
                <tr>
                  <th className="p-3">Bahan</th>
                  <th className="p-3">Jumlah per porsi</th>
                  <th className="p-3">Setara</th>
                  <th className="p-3">Stok</th>
                </tr>
              </thead>
              <tbody>
                {detail.items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-gray-500">
                      Resep belum diisi.
                    </td>
                  </tr>
                ) : (
                  detail.items.map((i) => (
                    <tr key={i.ingredientId} className="border-b last:border-0">
                      <td className="p-3">{i.ingredientName}</td>
                      <td className="p-3">
                        {i.quantity} {i.unitName}
                      </td>
                      <td className="p-3">
                        {i.baseQuantity} {i.baseUnitName}
                      </td>
                      <td className="p-3">
                        {i.stock} {i.baseUnitName}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {canEdit && detail.items.length > 0 && (
        <RecipeDeleteForm productId={detail.product.id} productName={detail.product.name} />
      )}

      {detail.items.length > 0 && (
        <p className="rounded-xl bg-white p-4 text-sm text-gray-900 shadow">
          Perkiraan HPP per porsi (dari stok sekarang): <strong>{formatRupiah(detail.stats.costPerServing)}</strong>
          {" · "}Bisa dibuat: <strong>{detail.stats.maxServings} porsi</strong>
        </p>
      )}
    </div>
  );
}