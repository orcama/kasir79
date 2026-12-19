import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/server/services/product-service";
import { createWaste } from "@/server/services/waste-service";
import { type Ctx, balanceOf, resetDb, seedBasics, stockUp } from "./helpers";

let ctx: Ctx;

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  await stockUp(ctx, 10);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("bahan terbuang", () => {
  it("mengurangi stok, mencatat alasan, dan tidak mengubah HPP", async () => {
    await createWaste({ productId: ctx.potato.id, quantity: 1.5, reason: "Busuk" }, ctx.user.id);

    const bal = await balanceOf(ctx.potato.id, ctx.warehouse.id);
    expect(bal.quantity).toBe("8.5");
    expect(bal.avgCost).toBe("15000");

    const move = await prisma.stockMovement.findFirstOrThrow({ where: { type: "WASTE" } });
    expect(move.quantity.toString()).toBe("-1.5");
    expect(move.note).toBe("Busuk");
    expect(move.createdById).toBe(ctx.user.id);
  });

  it("menolak jumlah melebihi stok dan tidak mengubah apa pun", async () => {
    await expect(
      createWaste({ productId: ctx.potato.id, quantity: 11, reason: "Salah hitung" }, ctx.user.id),
    ).rejects.toBeInstanceOf(ServiceError);

    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("10");
    expect(await prisma.stockMovement.count({ where: { type: "WASTE" } })).toBe(0);
  });

  it("dua pencatatan bersamaan tidak membuat stok negatif", async () => {
    const results = await Promise.allSettled([
      createWaste({ productId: ctx.potato.id, quantity: 6, reason: "A" }, ctx.user.id),
      createWaste({ productId: ctx.potato.id, quantity: 6, reason: "B" }, ctx.user.id),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("4");
  });
});