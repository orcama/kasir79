import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createOpname } from "@/server/services/opname-service";
import { ServiceError } from "@/server/services/product-service";
import { type Ctx, balanceOf, newKey, resetDb, seedBasics, stockUp } from "./helpers";

let ctx: Ctx;

function opnameInput(
  item: { expectedQty: number; actualQty: number; reason: string | undefined },
  key: string = newKey(),
) {
  return {
    idempotencyKey: key,
    note: undefined,
    items: [{ productId: ctx.potato.id, ...item }],
  };
}

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  await stockUp(ctx, 40);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("cek stok", () => {
  it("menyesuaikan stok kurang dan mencatat selisih beserta alasan", async () => {
    await createOpname(opnameInput({ expectedQty: 40, actualQty: 38, reason: "Susut timbang" }), ctx.user.id);

    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("38");

    const move = await prisma.stockMovement.findFirstOrThrow({ where: { type: "ADJUSTMENT" } });
    expect(move.quantity.toString()).toBe("-2");
    expect(move.note).toBe("Susut timbang");

    const item = await prisma.stockOpnameItem.findFirstOrThrow();
    expect(item.systemQty.toString()).toBe("40");
    expect(item.actualQty.toString()).toBe("38");
    expect(item.difference.toString()).toBe("-2");
  });

  it("menyesuaikan stok lebih", async () => {
    await createOpname(opnameInput({ expectedQty: 40, actualQty: 42, reason: "Salah catat" }), ctx.user.id);

    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("42");
    const move = await prisma.stockMovement.findFirstOrThrow({ where: { type: "ADJUSTMENT" } });
    expect(move.quantity.toString()).toBe("2");
  });

  it("stok yang sesuai tidak membuat penyesuaian dan tidak butuh alasan", async () => {
    await createOpname(opnameInput({ expectedQty: 40, actualQty: 40, reason: undefined }), ctx.user.id);

    expect(await prisma.stockMovement.count({ where: { type: "ADJUSTMENT" } })).toBe(0);
    const item = await prisma.stockOpnameItem.findFirstOrThrow();
    expect(item.difference.toString()).toBe("0");
  });

  it("menolak selisih tanpa alasan dan membatalkan seluruh cek stok", async () => {
    await expect(
      createOpname(opnameInput({ expectedQty: 40, actualQty: 38, reason: undefined }), ctx.user.id),
    ).rejects.toBeInstanceOf(ServiceError);

    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("40");
    expect(await prisma.stockOpname.count()).toBe(0);
    expect(await prisma.stockMovement.count({ where: { type: "ADJUSTMENT" } })).toBe(0);
  });

  it("menolak jika stok berubah sejak pengguna melihatnya", async () => {
    await expect(
      createOpname(opnameInput({ expectedQty: 39, actualQty: 38, reason: "Susut" }), ctx.user.id),
    ).rejects.toBeInstanceOf(ServiceError);

    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("40");
    expect(await prisma.stockOpname.count()).toBe(0);
  });

  it("mengirim dua kali dengan kunci yang sama hanya membuat satu cek stok", async () => {
    const input = opnameInput({ expectedQty: 40, actualQty: 38, reason: "Susut" }, newKey());

    const first = await createOpname(input, ctx.user.id);
    const second = await createOpname(input, ctx.user.id);

    expect(second.id).toBe(first.id);
    expect(await prisma.stockOpname.count()).toBe(1);
    expect(await prisma.stockMovement.count({ where: { type: "ADJUSTMENT" } })).toBe(1);
    expect((await balanceOf(ctx.potato.id, ctx.warehouse.id)).quantity).toBe("38");
  });
});