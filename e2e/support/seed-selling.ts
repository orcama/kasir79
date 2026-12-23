import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

const url = process.env.DATABASE_URL;
// Skrip ini menambah data, jadi hanya boleh jalan di database khusus tes.
if (!url || !/\/[^/?]*_test(\?.*)?$/.test(url)) {
  throw new Error("DATABASE_URL harus mengarah ke database yang namanya berakhiran _test");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

async function main() {
  const warehouse = await prisma.warehouse.findUniqueOrThrow({ where: { name: "Gudang Utama" } });
  const botol = await prisma.unit.findUniqueOrThrow({ where: { name: "Botol" } });

  const air = await prisma.product.create({
    data: {
      sku: "PJ-AIR-MINERAL",
      name: "Air Mineral",
      kind: "FINISHED_GOOD",
      baseUnitId: botol.id,
      sellingPrice: 5000,
    },
  });
  await prisma.stockBalance.create({
    data: { productId: air.id, warehouseId: warehouse.id, quantity: "3", avgCost: "2000" },
  });
}

main().finally(() => prisma.$disconnect());