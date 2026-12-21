import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/server/services/product-service";
import { saveRecipe } from "@/server/services/recipe-service";
import { type Ctx, resetDb, seedBasics } from "./helpers";

let ctx: Ctx;

function recipeInput(items: Array<{ ingredientId: string; unitId: string; quantity: number }>, productId?: string) {
  return { productId: productId ?? ctx.fries.id, note: undefined, items };
}

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("resep", () => {
  it("Pemilik menyimpan resep dan Gram dikonversi ke satuan dasar", async () => {
    await saveRecipe(
      recipeInput([{ ingredientId: ctx.cooked.id, unitId: ctx.gram.id, quantity: 150 }]),
      ctx.owner.id,
    );

    const item = await prisma.recipeItem.findFirstOrThrow();
    expect(item.quantity.toString()).toBe("150");
    expect(item.baseQuantity.toString()).toBe("0.15");
  });

  it("menyimpan ulang mengganti seluruh isi resep lama", async () => {
    await saveRecipe(
      recipeInput([{ ingredientId: ctx.cooked.id, unitId: ctx.gram.id, quantity: 150 }]),
      ctx.owner.id,
    );
    await saveRecipe(
      recipeInput([{ ingredientId: ctx.potato.id, unitId: ctx.kg.id, quantity: 1 }]),
      ctx.owner.id,
    );

    expect(await prisma.recipe.count()).toBe(1);
    const items = await prisma.recipeItem.findMany();
    expect(items).toHaveLength(1);
    expect(items[0].ingredientId).toBe(ctx.potato.id);
  });

  it("Admin Gudang tanpa izin ditolak dan tidak ada yang tersimpan", async () => {
    await expect(
      saveRecipe(
        recipeInput([{ ingredientId: ctx.cooked.id, unitId: ctx.gram.id, quantity: 150 }]),
        ctx.user.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);

    expect(await prisma.recipe.count()).toBe(0);
  });

  it("Admin Gudang yang diberi izin boleh mengatur resep", async () => {
    await prisma.user.update({ where: { id: ctx.user.id }, data: { canEditRecipes: true } });

    await saveRecipe(
      recipeInput([{ ingredientId: ctx.cooked.id, unitId: ctx.gram.id, quantity: 150 }]),
      ctx.user.id,
    );

    expect(await prisma.recipe.count()).toBe(1);
  });

  it("menolak bahan yang sama dua kali", async () => {
    await expect(
      saveRecipe(
        recipeInput([
          { ingredientId: ctx.cooked.id, unitId: ctx.gram.id, quantity: 100 },
          { ingredientId: ctx.cooked.id, unitId: ctx.kg.id, quantity: 1 },
        ]),
        ctx.owner.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("menolak produk jadi sebagai bahan", async () => {
    const other = await prisma.product.create({
      data: { sku: "PJ-LAIN", name: "Produk Lain", kind: "FINISHED_GOOD", baseUnitId: ctx.porsi.id },
    });

    await expect(
      saveRecipe(recipeInput([{ ingredientId: other.id, unitId: ctx.porsi.id, quantity: 1 }]), ctx.owner.id),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("menolak resep untuk barang yang bukan produk jadi", async () => {
    await expect(
      saveRecipe(
        recipeInput([{ ingredientId: ctx.cooked.id, unitId: ctx.gram.id, quantity: 150 }], ctx.potato.id),
        ctx.owner.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("gagal menyimpan tidak menghapus resep yang lama", async () => {
    await saveRecipe(
      recipeInput([{ ingredientId: ctx.cooked.id, unitId: ctx.gram.id, quantity: 150 }]),
      ctx.owner.id,
    );

    // Jeriken tidak punya aturan konversi untuk Kentang.
    await expect(
      saveRecipe(
        recipeInput([{ ingredientId: ctx.potato.id, unitId: ctx.jeriken.id, quantity: 1 }]),
        ctx.owner.id,
      ),
    ).rejects.toBeInstanceOf(ServiceError);

    const items = await prisma.recipeItem.findMany();
    expect(items).toHaveLength(1);
    expect(items[0].ingredientId).toBe(ctx.cooked.id);
  });

  it("mencatat isi sebelum dan sesudah di log audit", async () => {
    await saveRecipe(
      recipeInput([{ ingredientId: ctx.cooked.id, unitId: ctx.gram.id, quantity: 150 }]),
      ctx.owner.id,
    );
    await saveRecipe(
      recipeInput([{ ingredientId: ctx.cooked.id, unitId: ctx.gram.id, quantity: 200 }]),
      ctx.owner.id,
    );

    const logs = await prisma.auditLog.findMany({
      where: { action: "RECIPE_SAVE" },
      orderBy: { createdAt: "asc" },
    });
    expect(logs).toHaveLength(2);
    expect(logs[1].detail).toMatchObject({
      before: ["Kentang siap masak 150 Gram"],
      after: ["Kentang siap masak 200 Gram"],
    });
  });
});