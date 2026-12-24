import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { deleteRecipe } from "@/server/services/recipe-service";
import { balanceOf, resetDb, seedBasics, seedSelling, setBalance, type Ctx } from "./helpers";

let ctx: Ctx;

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  await seedSelling(ctx);
});

describe("hapus resep", () => {
  it("menghapus resep, menyembunyikan produk, dan mencatat riwayat", async () => {
    const result = await deleteRecipe(ctx.fries.id, ctx.owner.id);
    expect(result.productName).toBe("Kentang Goreng");

    expect(await prisma.recipe.count({ where: { productId: ctx.fries.id } })).toBe(0);
    expect(await prisma.recipeItem.count()).toBe(0);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: ctx.fries.id } });
    expect(product.isActive).toBe(false);

    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "RECIPE_DELETE" } });
    expect(log.userId).toBe(ctx.owner.id);
    expect((log.detail as { before: string[] }).before).toHaveLength(2);
  });

  it("tidak mengubah stok bahan", async () => {
    await deleteRecipe(ctx.fries.id, ctx.owner.id);
    expect((await balanceOf(ctx.cooked.id, ctx.warehouse.id)).quantity).toBe("8");
  });

  it("menolak Admin Gudang tanpa izin mengatur resep", async () => {
    await prisma.user.update({ where: { id: ctx.user.id }, data: { canEditRecipes: false } });
    await expect(deleteRecipe(ctx.fries.id, ctx.user.id)).rejects.toThrow(/izin/);
    expect(await prisma.recipe.count()).toBe(1);
  });

  it("menolak produk yang bukan produk jadi dan produk tanpa resep", async () => {
    await expect(deleteRecipe(ctx.potato.id, ctx.owner.id)).rejects.toThrow(/produk jadi/);
    await deleteRecipe(ctx.fries.id, ctx.owner.id);
    await expect(deleteRecipe(ctx.fries.id, ctx.owner.id)).rejects.toThrow(/belum punya resep/);
  });

  it("menolak kalau produk masih punya stok sendiri", async () => {
    await setBalance(ctx, ctx.fries.id, 5, 1000);
    await expect(deleteRecipe(ctx.fries.id, ctx.owner.id)).rejects.toThrow(/stok sendiri/);
    expect(await prisma.recipe.count()).toBe(1);
    const product = await prisma.product.findUniqueOrThrow({ where: { id: ctx.fries.id } });
    expect(product.isActive).toBe(true);
  });
});