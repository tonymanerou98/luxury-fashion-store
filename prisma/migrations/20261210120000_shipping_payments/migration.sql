-- Shipping carriers, pickup points, shipments and payment capture/refund dates.
-- Adds columns and a table only: existing products and orders are unchanged.
-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "weightGrams" INTEGER;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "paymentCapturedAt" TIMESTAMP(3),
ADD COLUMN     "pickupPointAddress" TEXT,
ADD COLUMN     "pickupPointId" TEXT,
ADD COLUMN     "pickupPointName" TEXT,
ADD COLUMN     "refundedAt" TIMESTAMP(3),
ADD COLUMN     "shippingCarrier" TEXT,
ADD COLUMN     "shippingCostOre" INTEGER,
ADD COLUMN     "shippingServiceCode" TEXT,
ADD COLUMN     "shippingServiceName" TEXT;

-- CreateTable
CREATE TABLE "Shipment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "carrier" TEXT NOT NULL,
    "serviceCode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'BOOKED',
    "testMode" BOOLEAN NOT NULL DEFAULT false,
    "shipmentNumber" TEXT,
    "trackingNumber" TEXT,
    "trackingUrl" TEXT,
    "labelPdf" BYTEA,
    "labelUrl" TEXT,
    "weightGrams" INTEGER NOT NULL,
    "lengthCm" INTEGER NOT NULL,
    "widthCm" INTEGER NOT NULL,
    "heightCm" INTEGER NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "lastError" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_orderId_key" ON "Shipment"("orderId");

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

