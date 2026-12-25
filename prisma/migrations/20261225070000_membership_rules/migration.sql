ALTER TABLE "Membership"
  ADD COLUMN "rulesAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "requestedShares" INTEGER NOT NULL DEFAULT 1;
