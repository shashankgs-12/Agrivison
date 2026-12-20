-- CreateEnum
CREATE TYPE "EquipmentCategory" AS ENUM ('TRACTOR', 'PLOUGH', 'CULTIVATOR', 'ROTAVATOR', 'SEED_DRILL', 'HARVESTER', 'TRACTOR_TRAILER', 'SPRAYER', 'POWER_TILLER', 'OTHER');

-- CreateEnum
CREATE TYPE "RentalUnit" AS ENUM ('HOUR', 'DAY', 'ACRE');

-- CreateEnum
CREATE TYPE "RentalStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED');

-- CreateTable
CREATE TABLE "Equipment" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "EquipmentCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "images" TEXT[],
    "village" TEXT NOT NULL,
    "town" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "contactPhone" TEXT NOT NULL,
    "operatorAvailable" BOOLEAN NOT NULL DEFAULT false,
    "transportationAvailable" BOOLEAN NOT NULL DEFAULT false,
    "additionalCharges" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conditions" TEXT NOT NULL,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "workingStart" INTEGER NOT NULL DEFAULT 540,
    "workingEnd" INTEGER NOT NULL DEFAULT 1020,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentPrice" (
    "equipmentId" TEXT NOT NULL,
    "unit" "RentalUnit" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "EquipmentPrice_pkey" PRIMARY KEY ("equipmentId","unit")
);

-- CreateTable
CREATE TABLE "EquipmentBlock" (
    "id" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "start" INTEGER NOT NULL,
    "end" INTEGER NOT NULL,

    CONSTRAINT "EquipmentBlock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalBooking" (
    "id" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "start" INTEGER NOT NULL,
    "end" INTEGER NOT NULL,
    "unit" "RentalUnit" NOT NULL,
    "quantity" DECIMAL(10,2) NOT NULL,
    "estimatedPrice" DECIMAL(14,2) NOT NULL,
    "finalPrice" DECIMAL(14,2),
    "location" TEXT NOT NULL,
    "notes" TEXT,
    "status" "RentalStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalNotification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RentalNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Equipment_category_available_idx" ON "Equipment"("category", "available");

-- CreateIndex
CREATE INDEX "Equipment_ownerId_idx" ON "Equipment"("ownerId");

-- CreateIndex
CREATE INDEX "EquipmentBlock_equipmentId_date_idx" ON "EquipmentBlock"("equipmentId", "date");

-- CreateIndex
CREATE INDEX "RentalBooking_equipmentId_date_status_idx" ON "RentalBooking"("equipmentId", "date", "status");

-- CreateIndex
CREATE INDEX "RentalBooking_farmerId_createdAt_idx" ON "RentalBooking"("farmerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RentalBooking_farmerId_requestKey_key" ON "RentalBooking"("farmerId", "requestKey");

-- CreateIndex
CREATE INDEX "RentalNotification_userId_createdAt_idx" ON "RentalNotification"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentPrice" ADD CONSTRAINT "EquipmentPrice_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentBlock" ADD CONSTRAINT "EquipmentBlock_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalBooking" ADD CONSTRAINT "RentalBooking_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalBooking" ADD CONSTRAINT "RentalBooking_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalNotification" ADD CONSTRAINT "RentalNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

