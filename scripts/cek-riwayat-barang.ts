import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  const name = process.argv[2];
  if (!name) throw new Error('Pakai: pnpm exec tsx scripts/cek-riwayat-barang.ts "Nama barang"');

  const product = await prisma.product.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
  });
  if (!product) throw new Error(`Barang "${name}" tidak ditemukan`);
  const id = product.id;

  console.log(`Barang: ${product.name} (${product.sku})`);
  console.table({
    "Riwayat stok": await prisma.stockMovement.count({ where: { productId: id } }),
    "Saldo stok": await prisma.stockBalance.count({ where: { productId: id } }),
    "Pembelian": await prisma.purchaseItem.count({ where: { productId: id } }),
    "Penjualan": await prisma.saleItem.count({ where: { productId: id } }),
    "Cek stok": await prisma.stockOpnameItem.count({ where: { productId: id } }),
    "Pengolahan": await prisma.productionBatch.count({
      where: { OR: [{ inputProductId: id }, { outputProductId: id }] },
    }),
    "Dipakai di resep": await prisma.recipeItem.count({ where: { ingredientId: id } }),
    "Punya resep": await prisma.recipe.count({ where: { productId: id } }),
  });

  const balances = await prisma.stockBalance.findMany({ where: { productId: id } });
  console.log(
    "Isi saldo stok:",
    balances.map((b) => ({ jumlah: b.quantity.toString(), hppRataRata: b.avgCost.toString() })),
  );
}

main().finally(() => prisma.$disconnect());