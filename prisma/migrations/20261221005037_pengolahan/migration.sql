-- CreateTable
CREATE TABLE "production_batches" (
    "id" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "inputProductId" TEXT NOT NULL,
    "outputProductId" TEXT NOT NULL,
    "inputQty" DECIMAL(14,3) NOT NULL,
    "outputQty" DECIMAL(14,3) NOT NULL,
    "wasteQty" DECIMAL(14,3) NOT NULL,
    "inputCost" INTEGER NOT NULL,
    "note" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "production_batches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "production_batches_idempotencyKey_key" ON "production_batches"("idempotencyKey");

-- CreateIndex
CREATE INDEX "production_batches_createdAt_idx" ON "production_batches"("createdAt");

-- AddForeignKey
ALTER TABLE "production_batches" ADD CONSTRAINT "production_batches_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_batches" ADD CONSTRAINT "production_batches_inputProductId_fkey" FOREIGN KEY ("inputProductId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_batches" ADD CONSTRAINT "production_batches_outputProductId_fkey" FOREIGN KEY ("outputProductId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_batches" ADD CONSTRAINT "production_batches_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
