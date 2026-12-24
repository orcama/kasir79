import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  await prisma.warehouse.upsert({
    where: { name: "Gudang Utama" },
    update: {},
    create: { name: "Gudang Utama" },
  });

  const unitNames: Array<[string, string]> = [
    ["Kg", "kg"], ["Gram", "g"], ["Liter", "l"], ["Ml", "ml"], ["Botol", "btl"],
    ["Butir", "btr"], ["Pcs", "pcs"], ["Dus", "dus"], ["Sak", "sak"],
    ["Jeriken", "jrk"], ["Lusin", "lsn"], ["Porsi", "porsi"],
  ];
  const units: Record<string, string> = {};
  for (const [name, symbol] of unitNames) {
    const u = await prisma.unit.upsert({ where: { name }, update: {}, create: { name, symbol } });
    units[name] = u.id;
  }

  for (const name of ["Bahan baku", "Bahan setengah jadi", "Bahan pendukung", "Kemasan", "Makanan"]) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }

  const password = await bcrypt.hash(process.env.SEED_PASSWORD ?? "password123", 10);
  const users = [
    { name: "Pemilik Demo", email: "owner@demo.local", username: "owner", role: "OWNER" as const },
    { name: "Admin Gudang Demo", email: "gudang@demo.local", username: "gudang", role: "ADMIN_GUDANG" as const },
    { name: "Kasir Demo", email: "kasir@demo.local", username: "kasir", role: "KASIR" as const },
  ];
  for (const u of users) {
    await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: { ...u, passwordHash: password },
    });
  }

  const potato = await prisma.product.upsert({
    where: { sku: "BB-KENTANG" },
    update: {},
    create: { sku: "BB-KENTANG", name: "Kentang", kind: "RAW_MATERIAL", baseUnitId: units["Kg"], purchasePrice: 15000, minStock: 10 },
  });
  await prisma.unitConversion.upsert({
    where: { productId_unitId: { productId: potato.id, unitId: units["Dus"] } },
    update: {},
    create: { productId: potato.id, unitId: units["Dus"], factor: 20 },
  });

  console.log("Seed selesai. Login demo: owner / gudang / kasir, password: password123");
}

main().finally(() => prisma.$disconnect());
