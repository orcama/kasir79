import bcrypt from "bcryptjs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/server/services/product-service";
import {
  createUser,
  resetPassword,
  updateUser,
  type NewUserInput,
  type UpdateUserInput,
} from "@/server/services/user-service";
import { type Ctx, resetDb, seedBasics } from "./helpers";

let ctx: Ctx;

const base: NewUserInput = {
  name: "Sari",
  username: "sari",
  email: "sari@toko.com",
  role: "KASIR",
  password: "rahasia123",
  canEditRecipes: false,
  canVoidSales: false,
  canViewHistory: false,
};

const make = (over: Partial<NewUserInput> = {}) => createUser({ ...base, ...over }, ctx.owner.id);

const change = (id: string, over: Partial<UpdateUserInput>, actorId: string) =>
  updateUser(
    {
      id,
      name: "Sari",
      role: "KASIR",
      isActive: true,
      canEditRecipes: false,
      canVoidSales: false,
      canViewHistory: false,
      ...over,
    },
    actorId,
  );

const admin = () => make({ username: "adm", email: "adm@toko.com", role: "ADMIN_GUDANG" });

beforeEach(async () => {
  await resetDb();
  ctx = await seedBasics();
  // Pastikan ctx.owner satu-satunya Pemilik aktif.
  await prisma.user.updateMany({
    where: { role: "OWNER", id: { not: ctx.owner.id } },
    data: { isActive: false },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("kelola pengguna", () => {
  it("membuat pengguna dengan password ter-hash dan audit tanpa password", async () => {
    const user = await make({ canVoidSales: true });

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.passwordHash).not.toBe("rahasia123");
    expect(await bcrypt.compare("rahasia123", row.passwordHash)).toBe(true);
    expect(row.canVoidSales).toBe(true);

    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "USER_CREATE", entityId: user.id } });
    expect(JSON.stringify(audit.detail)).not.toContain("rahasia123");
  });

  it("menolak username atau email yang sudah dipakai", async () => {
    await make();

    await expect(make({ email: "lain@toko.com" })).rejects.toBeInstanceOf(ServiceError);
    await expect(make({ username: "lain" })).rejects.toBeInstanceOf(ServiceError);
    expect(await prisma.user.count({ where: { username: "lain" } })).toBe(0);
  });

  it("menonaktifkan pengguna dan mencatat perubahannya", async () => {
    const user = await make();
    await change(user.id, { isActive: false }, ctx.owner.id);

    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).isActive).toBe(false);
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "USER_UPDATE", entityId: user.id } });
    expect(JSON.stringify(audit.detail)).toContain("isActive");
  });

  it("Pemilik tidak bisa menonaktifkan atau menurunkan dirinya sendiri", async () => {
    await expect(change(ctx.owner.id, { role: "OWNER", isActive: false }, ctx.owner.id)).rejects.toBeInstanceOf(
      ServiceError,
    );
    await expect(change(ctx.owner.id, { role: "KASIR" }, ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: ctx.owner.id } });
    expect(row.role).toBe("OWNER");
    expect(row.isActive).toBe(true);
  });

  it("Pemilik aktif terakhir tidak bisa diturunkan atau dinonaktifkan orang lain", async () => {
    const adm = await admin();

    await expect(change(ctx.owner.id, { role: "KASIR" }, adm.id)).rejects.toBeInstanceOf(ServiceError);
    await expect(change(ctx.owner.id, { role: "OWNER", isActive: false }, adm.id)).rejects.toBeInstanceOf(
      ServiceError,
    );

    const row = await prisma.user.findUniqueOrThrow({ where: { id: ctx.owner.id } });
    expect(row.role).toBe("OWNER");
    expect(row.isActive).toBe(true);
  });

  it("boleh menurunkan Pemilik selama masih ada Pemilik aktif lain", async () => {
    const owner2 = await make({ username: "owner2", email: "o2@toko.com", role: "OWNER" });

    await change(ctx.owner.id, { role: "KASIR" }, owner2.id);

    expect((await prisma.user.findUniqueOrThrow({ where: { id: ctx.owner.id } })).role).toBe("KASIR");
  });

  it("izin tambahan dikosongkan saat peran menjadi Pemilik", async () => {
    const user = await make({ canVoidSales: true });

    await change(user.id, { role: "OWNER", canVoidSales: true }, ctx.owner.id);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.role).toBe("OWNER");
    expect(row.canVoidSales).toBe(false);
  });

  it("mengganti password dan mencatat audit tanpa password", async () => {
    const user = await make();

    await resetPassword(user.id, "baru-12345", ctx.owner.id);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await bcrypt.compare("baru-12345", row.passwordHash)).toBe(true);
    expect(await bcrypt.compare("rahasia123", row.passwordHash)).toBe(false);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { action: "USER_PASSWORD_RESET", entityId: user.id },
    });
    expect(JSON.stringify(audit.detail)).not.toContain("baru-12345");

    await expect(resetPassword(user.id, "pendek", ctx.owner.id)).rejects.toBeInstanceOf(ServiceError);
  });

  it("dua penurunan Pemilik bersamaan tidak bisa menyisakan nol Pemilik", async () => {
    const owner2 = await make({ username: "owner2", email: "o2@toko.com", role: "OWNER" });
    const adm = await admin();

    const results = await Promise.allSettled([
      change(ctx.owner.id, { role: "KASIR" }, adm.id),
      change(owner2.id, { role: "KASIR" }, adm.id),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(await prisma.user.count({ where: { role: "OWNER", isActive: true } })).toBe(1);
  });
});