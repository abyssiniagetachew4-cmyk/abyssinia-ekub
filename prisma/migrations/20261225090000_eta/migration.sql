-- AlterTable
ALTER TABLE "Equb" ADD COLUMN     "drawTime" TEXT NOT NULL DEFAULT '18:00';

-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "seenAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Round" ADD COLUMN     "fallbackReason" TEXT,
ADD COLUMN     "postponedAt" TIMESTAMP(3),
ADD COLUMN     "winnerName" TEXT,
ADD COLUMN     "winnerUserId" TEXT;

-- AlterTable
ALTER TABLE "Payout" ALTER COLUMN "amountSantim" SET DATA TYPE BIGINT;

-- CreateTable
CREATE TABLE "Debt" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "shareId" TEXT NOT NULL,
    "amountSantim" INTEGER NOT NULL,

    CONSTRAINT "Debt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Settlement" (
    "id" TEXT NOT NULL,
    "payoutId" TEXT NOT NULL,
    "debtId" TEXT NOT NULL,
    "amountSantim" INTEGER NOT NULL,

    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Debt_roundId_shareId_key" ON "Debt"("roundId", "shareId");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_payoutId_debtId_key" ON "Settlement"("payoutId", "debtId");

-- AddForeignKey
ALTER TABLE "Debt" ADD CONSTRAINT "Debt_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "Round"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Debt" ADD CONSTRAINT "Debt_shareId_fkey" FOREIGN KEY ("shareId") REFERENCES "Share"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_debtId_fkey" FOREIGN KEY ("debtId") REFERENCES "Debt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
