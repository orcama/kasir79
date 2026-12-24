import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { computeRecipeStats } from "@/lib/recipe";
import { ConversionError, toBaseQuantity } from "@/lib/units";
import type { RecipeInput } from "@/lib/validators/recipe";
import { ServiceError } from "./product-service";

const WAREHOUSE_NAME = "Gudang Utama";

/** Pemilik selalu boleh; Admin Gudang hanya jika diberi izin oleh Pemilik. */
export async function canEditRecipes(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) return false;
  return user.role === "OWNER" || (user.role === "ADMIN_GUDANG" && user.canEditRecipes);
}

async function warehouseIdOrNone() {
  const warehouse = await prisma.warehouse.findUnique({ where: { name: WAREHOUSE_NAME } });
  return warehouse?.id ?? "none";
}

export async function listRecipeOverview() {
  const warehouseId = await warehouseIdOrNone();

  const products = await prisma.product.findMany({
    where: { kind: "FINISHED_GOOD", isActive: true },
    orderBy: { name: "asc" },
    include: {
      recipe: {
        include: {
          items: {
            include: { ingredient: { include: { balances: { where: { warehouseId } } } } },
          },
        },
      },
    },
  });

  return products.map((p) => {
    const items = p.recipe?.items ?? [];
    const stats = computeRecipeStats(
      items.map((i) => ({
        baseQuantity: i.baseQuantity.toString(),
        stock: i.ingredient.balances[0]?.quantity.toString() ?? "0",
        avgCost: i.ingredient.balances[0]?.avgCost.toString() ?? "0",
      })),
    );
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      itemCount: items.length,
      costPerServing: stats.costPerServing,
      maxServings: stats.maxServings,
    };
  });
}

export async function getRecipeDetail(productId: string) {
  const warehouseId = await warehouseIdOrNone();

  const product = await prisma.product.findFirst({
    where: { id: productId, kind: "FINISHED_GOOD", isActive: true },
    include: {
      baseUnit: true,
      recipe: {
        include: {
          items: {
            orderBy: { position: "asc" },
            include: {
              unit: true,
              ingredient: { include: { baseUnit: true, balances: { where: { warehouseId } } } },
            },
          },
        },
      },
    },
  });
  if (!product) return null;

  const items = (product.recipe?.items ?? []).map((i) => ({
    ingredientId: i.ingredientId,
    ingredientName: i.ingredient.name,
    unitId: i.unitId,
    unitName: i.unit.name,
    quantity: i.quantity.toString(),
    baseQuantity: i.baseQuantity.toString(),
    baseUnitName: i.ingredient.baseUnit.name,
    stock: Number(i.ingredient.balances[0]?.quantity ?? 0),
    avgCost: i.ingredient.balances[0]?.avgCost.toString() ?? "0",
  }));

  const stats = computeRecipeStats(
    items.map((i) => ({ baseQuantity: i.baseQuantity, stock: i.stock, avgCost: i.avgCost })),
  );

  return {
    product: { id: product.id, name: product.name },
    note: product.recipe?.note ?? "",
    items,
    stats,
  };
}

export async function listIngredientOptions(excludeProductId: string) {
  const warehouseId = await warehouseIdOrNone();

  const products = await prisma.product.findMany({
    where: { isActive: true, kind: { not: "FINISHED_GOOD" }, id: { not: excludeProductId } },
    include: {
      baseUnit: true,
      conversions: { include: { unit: true } },
      balances: { where: { warehouseId } },
    },
    orderBy: { name: "asc" },
  });

  return products.map((p) => ({
    id: p.id,
    name: p.name,
    baseUnitName: p.baseUnit.name,
    avgCost: Number(p.balances[0]?.avgCost ?? 0),
    units: [
      { id: p.baseUnitId, name: p.baseUnit.name, factor: "1" },
      ...p.conversions.map((c) => ({ id: c.unitId, name: c.unit.name, factor: c.factor.toString() })),
    ],
  }));
}

export async function saveRecipe(input: RecipeInput, userId: string) {
  if (!(await canEditRecipes(userId))) {
    throw new ServiceError("Anda belum diberi izin mengatur resep. Hubungi Pemilik.");
  }

  const ids = input.items.map((i) => i.ingredientId);
  if (new Set(ids).size !== ids.length) {
    throw new ServiceError("Ada bahan yang dimasukkan dua kali. Gabungkan menjadi satu baris.");
  }

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: { id: input.productId, isActive: true, kind: "FINISHED_GOOD" },
    });
    if (!product) throw new ServiceError("Resep hanya bisa dibuat untuk produk jadi yang aktif.");

    const ingredients = await tx.product.findMany({
      where: { id: { in: ids }, isActive: true, kind: { not: "FINISHED_GOOD" } },
      include: { conversions: true },
    });
    const byId = new Map(ingredients.map((p) => [p.id, p]));

    const lines = input.items.map((item, index) => {
      const label = `Baris ${index + 1}`;
      const ingredient = byId.get(item.ingredientId);
      if (!ingredient) {
        throw new ServiceError(`${label}: bahan tidak ditemukan, sudah nonaktif, atau berupa produk jadi.`);
      }

      let base: Decimal;
      try {
        base = toBaseQuantity(
          item.quantity,
          item.unitId,
          ingredient.baseUnitId,
          ingredient.conversions.map((c) => ({ unitId: c.unitId, factor: c.factor.toString() })),
        ).toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
      } catch (error) {
        if (error instanceof ConversionError) {
          throw new ServiceError(`${label} (${ingredient.name}): ${error.message}`);
        }
        throw error;
      }
      if (base.lte(0)) throw new ServiceError(`${label} (${ingredient.name}): jumlah terlalu kecil.`);

      return { item, ingredient, base };
    });

    const existing = await tx.recipe.findUnique({
      where: { productId: product.id },
      include: { items: { orderBy: { position: "asc" }, include: { ingredient: true, unit: true } } },
    });
    const before = existing?.items.map((i) => `${i.ingredient.name} ${i.quantity.toString()} ${i.unit.name}`) ?? [];

    const recipe = await tx.recipe.upsert({
      where: { productId: product.id },
      update: { note: input.note ?? null, updatedById: userId },
      create: { productId: product.id, note: input.note ?? null, updatedById: userId },
    });

    await tx.recipeItem.deleteMany({ where: { recipeId: recipe.id } });
    await tx.recipeItem.createMany({
      data: lines.map((l, index) => ({
        recipeId: recipe.id,
        ingredientId: l.ingredient.id,
        unitId: l.item.unitId,
        position: index,
        quantity: l.item.quantity.toString(),
        baseQuantity: l.base.toString(),
      })),
    });

    const units = await tx.unit.findMany({ where: { id: { in: lines.map((l) => l.item.unitId) } } });
    const unitName = new Map(units.map((u) => [u.id, u.name]));
    const after = lines.map(
      (l) => `${l.ingredient.name} ${l.item.quantity} ${unitName.get(l.item.unitId) ?? ""}`.trim(),
    );

    await tx.auditLog.create({
      data: {
        userId,
        action: "RECIPE_SAVE",
        entity: "Recipe",
        entityId: recipe.id,
        detail: { product: product.name, before, after },
      },
    });

    return recipe;
  });
}

/** Menghapus resep sebuah produk jadi dan menyembunyikan produknya dari menu kasir. */
export async function deleteRecipe(productId: string, userId: string) {
  if (!(await canEditRecipes(userId))) {
    throw new ServiceError("Anda belum diberi izin mengatur resep. Hubungi Pemilik.");
  }

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: productId } });
    if (!product || product.kind !== "FINISHED_GOOD") {
      throw new ServiceError("Resep hanya ada untuk produk jadi.");
    }

    const recipe = await tx.recipe.findUnique({
      where: { productId },
      include: { items: { orderBy: { position: "asc" }, include: { ingredient: true, unit: true } } },
    });
    if (!recipe) throw new ServiceError("Produk ini belum punya resep.");

    const own = await tx.stockBalance.aggregate({ where: { productId }, _sum: { quantity: true } });
    if (new Decimal(own._sum.quantity?.toString() ?? "0").gt(0)) {
      throw new ServiceError(
        "Produk ini masih punya stok sendiri. Selesaikan dulu lewat Cek Stok, baru hapus resepnya.",
      );
    }

    const before = recipe.items.map((i) => `${i.ingredient.name} ${i.quantity.toString()} ${i.unit.name}`);

    let deletedCount = 0;
    try {
      await tx.recipeItem.deleteMany({ where: { recipeId: recipe.id } });
      deletedCount = (await tx.recipe.deleteMany({ where: { id: recipe.id } })).count;
    } catch (error) {
      if ((error as { code?: string }).code === "P2003") {
        throw new ServiceError("Resep ini masih dipakai data lain sehingga tidak bisa dihapus.");
      }
      throw error;
    }
    if (deletedCount === 0) throw new ServiceError("Resep ini sudah dihapus.");

    const wasActive = product.isActive;
    if (wasActive) {
      await tx.product.update({ where: { id: productId }, data: { isActive: false } });
    }

    await tx.auditLog.create({
      data: {
        userId,
        action: "RECIPE_DELETE",
        entity: "Recipe",
        entityId: recipe.id,
        detail: { product: product.name, before, productDeactivated: wasActive },
      },
    });

    return { productName: product.name };
  });
}