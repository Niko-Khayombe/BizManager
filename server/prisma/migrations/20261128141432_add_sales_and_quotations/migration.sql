/*
  Warnings:

  - A unique constraint covering the columns `[businessId,id]` on the table `customers` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED');

-- CreateEnum
CREATE TYPE "SaleStatus" AS ENUM ('DRAFT', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "quotes" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT,
    "quoteNumber" TEXT NOT NULL,
    "status" "QuoteStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "tax" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "validUntil" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_items" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "discount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "quote_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT,
    "quoteId" TEXT,
    "saleNumber" TEXT NOT NULL,
    "status" "SaleStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "tax" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_items" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "discount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "sale_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quotes_businessId_status_createdAt_idx" ON "quotes"("businessId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "quotes_businessId_customerId_idx" ON "quotes"("businessId", "customerId");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_businessId_quoteNumber_key" ON "quotes"("businessId", "quoteNumber");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_businessId_id_key" ON "quotes"("businessId", "id");

-- CreateIndex
CREATE INDEX "quote_items_businessId_quoteId_idx" ON "quote_items"("businessId", "quoteId");

-- CreateIndex
CREATE INDEX "quote_items_businessId_productId_idx" ON "quote_items"("businessId", "productId");

-- CreateIndex
CREATE INDEX "sales_businessId_status_createdAt_idx" ON "sales"("businessId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "sales_businessId_customerId_idx" ON "sales"("businessId", "customerId");

-- CreateIndex
CREATE UNIQUE INDEX "sales_businessId_saleNumber_key" ON "sales"("businessId", "saleNumber");

-- CreateIndex
CREATE UNIQUE INDEX "sales_businessId_id_key" ON "sales"("businessId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "sales_businessId_quoteId_key" ON "sales"("businessId", "quoteId");

-- CreateIndex
CREATE INDEX "sale_items_businessId_saleId_idx" ON "sale_items"("businessId", "saleId");

-- CreateIndex
CREATE INDEX "sale_items_businessId_productId_idx" ON "sale_items"("businessId", "productId");

-- CreateIndex
CREATE INDEX "sale_items_businessId_locationId_idx" ON "sale_items"("businessId", "locationId");

-- CreateIndex
CREATE UNIQUE INDEX "customers_businessId_id_key" ON "customers"("businessId", "id");

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_businessId_customerId_fkey" FOREIGN KEY ("businessId", "customerId") REFERENCES "customers"("businessId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_items" ADD CONSTRAINT "quote_items_businessId_quoteId_fkey" FOREIGN KEY ("businessId", "quoteId") REFERENCES "quotes"("businessId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_items" ADD CONSTRAINT "quote_items_businessId_productId_fkey" FOREIGN KEY ("businessId", "productId") REFERENCES "products"("businessId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_businessId_customerId_fkey" FOREIGN KEY ("businessId", "customerId") REFERENCES "customers"("businessId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_businessId_quoteId_fkey" FOREIGN KEY ("businessId", "quoteId") REFERENCES "quotes"("businessId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_businessId_saleId_fkey" FOREIGN KEY ("businessId", "saleId") REFERENCES "sales"("businessId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_businessId_productId_fkey" FOREIGN KEY ("businessId", "productId") REFERENCES "products"("businessId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_businessId_locationId_fkey" FOREIGN KEY ("businessId", "locationId") REFERENCES "stock_locations"("businessId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
