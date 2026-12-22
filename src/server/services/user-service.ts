import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "./product-service";

export type RoleName = "OWNER" | "ADMIN_GUDANG" | "KASIR";

export type NewUserInput = {
  name: string;
  username: string;
  email: string;
  role: RoleName;
  password: string;
  canEditRecipes: boolean;
  canVoidSales: boolean;
  canViewHistory: boolean;
};

export type UpdateUserInput = {
  id: string;
  name: string;
  role: RoleName;
  isActive: boolean;
  canEditRecipes: boolean;
  canVoidSales: boolean;
  canViewHistory: boolean;
};

// Hanya kolom ini yang boleh keluar dari service. passwordHash tidak pernah ikut.
const USER_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
  isActive: true,
  canEditRecipes: true,
  canVoidSales: true,
  canViewHistory: true,
  createdAt: true,
} as const;

const BCRYPT_COST = 10;

function assertPassword(password: string) {
  if (password.length < 8 || password.length > 72) {
    throw new ServiceError("Password harus 8 sampai 72 karakter.");
  }
}

const isUniqueViolation = (e: unknown) =>
  typeof e === "object" && e !== null && "code" in e && e.code === "P2002";

export async function listUsers() {
  return prisma.user.findMany({
    select: USER_SELECT,
    orderBy: [{ isActive: "desc" }, { role: "asc" }, { name: "asc" }],
  });
}

export async function createUser(input: NewUserInput, actorId: string) {
  assertPassword(input.password);

  const clash = await prisma.user.findFirst({
    where: { OR: [{ username: input.username }, { email: input.email }] },
    select: { id: true },
  });
  if (clash) throw new ServiceError("Username atau email sudah dipakai pengguna lain.");

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  // Pemilik selalu punya semua izin, jadi izin tambahan tidak disimpan untuknya.
  const isOwner = input.role === "OWNER";

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: input.name,
          username: input.username,
          email: input.email,
          role: input.role,
          passwordHash,
          canEditRecipes: !isOwner && input.canEditRecipes,
          canVoidSales: !isOwner && input.canVoidSales,
          canViewHistory: !isOwner && input.canViewHistory,
        },
        select: USER_SELECT,
      });
      await tx.auditLog.create({
        data: {
          userId: actorId,
          action: "USER_CREATE",
          entity: "User",
          entityId: user.id,
          detail: { username: user.username, role: user.role },
        },
      });
      return user;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ServiceError("Username atau email sudah dipakai pengguna lain.");
    throw error;
  }
}

export async function updateUser(input: UpdateUserInput, actorId: string) {
  return prisma.$transaction(async (tx) => {
    // Kunci semua Pemilik aktif. Dua perubahan bersamaan jadi antre, sehingga tidak
    // mungkin keduanya lolos lalu menyisakan nol Pemilik.
    await tx.$queryRaw`SELECT id FROM users WHERE role = 'OWNER' AND "isActive" = true FOR UPDATE`;

    const target = await tx.user.findUnique({ where: { id: input.id }, select: USER_SELECT });
    if (!target) throw new ServiceError("Pengguna tidak ditemukan.");

    if (target.id === actorId && (!input.isActive || input.role !== target.role)) {
      throw new ServiceError("Anda tidak bisa menonaktifkan akun sendiri atau mengubah peran Anda sendiri.");
    }

    const losesOwner =
      target.role === "OWNER" && target.isActive && (input.role !== "OWNER" || !input.isActive);
    if (losesOwner) {
      const others = await tx.user.count({
        where: { role: "OWNER", isActive: true, id: { not: target.id } },
      });
      if (others === 0) throw new ServiceError("Harus ada minimal satu Pemilik yang aktif.");
    }

    const isOwner = input.role === "OWNER";
    const data = {
      name: input.name,
      role: input.role,
      isActive: input.isActive,
      canEditRecipes: !isOwner && input.canEditRecipes,
      canVoidSales: !isOwner && input.canVoidSales,
      canViewHistory: !isOwner && input.canViewHistory,
    };

    const updated = await tx.user.update({ where: { id: target.id }, data, select: USER_SELECT });

    const changes = Object.fromEntries(
      (Object.keys(data) as Array<keyof typeof data>)
        .filter((key) => data[key] !== target[key])
        .map((key) => [key, { from: target[key], to: data[key] }]),
    );
    if (Object.keys(changes).length > 0) {
      await tx.auditLog.create({
        data: {
          userId: actorId,
          action: "USER_UPDATE",
          entity: "User",
          entityId: target.id,
          detail: { username: target.username, changes },
        },
      });
    }
    return updated;
  });
}

export async function resetPassword(userId: string, password: string, actorId: string) {
  assertPassword(password);
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true, username: true } });
    if (!user) throw new ServiceError("Pengguna tidak ditemukan.");

    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await tx.auditLog.create({
      data: {
        userId: actorId,
        action: "USER_PASSWORD_RESET",
        entity: "User",
        entityId: userId,
        detail: { username: user.username },
      },
    });
  });
}