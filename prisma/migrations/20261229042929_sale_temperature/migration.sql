-- CreateEnum
CREATE TYPE "Temperature" AS ENUM ('HOT', 'COLD');

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "offersTemperature" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "sale_items" ADD COLUMN     "temperature" "Temperature";
