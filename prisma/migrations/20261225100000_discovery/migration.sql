-- AlterTable
ALTER TABLE "User" ADD COLUMN     "discoveryAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Equb" ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "isPublic" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "maxShares" INTEGER NOT NULL DEFAULT 100;

-- Preserve capacity for existing large groups.
UPDATE "Equb" e SET "maxShares" = counts.issued
FROM (
  SELECT m."equbId", COUNT(*)::integer AS issued
  FROM "Share" s JOIN "Membership" m ON m.id = s."membershipId"
  GROUP BY m."equbId" HAVING COUNT(*) > 100
) counts WHERE counts."equbId" = e.id;

-- A group needs at least two participants.
ALTER TABLE "Equb" ADD CONSTRAINT "Equb_min_capacity" CHECK ("maxShares" >= 2);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "equbId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Report_reporterId_equbId_key" ON "Report"("reporterId", "equbId");

-- CreateIndex
CREATE INDEX "Equb_isPublic_status_startDate_idx" ON "Equb"("isPublic", "status", "startDate");

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_equbId_fkey" FOREIGN KEY ("equbId") REFERENCES "Equb"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
