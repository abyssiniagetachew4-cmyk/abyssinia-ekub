import type { Prisma } from "@prisma/client";

export function personalReceipts(userId: string): Prisma.ContributionWhereInput {
  return {
    status: "CONFIRMED", corrections: { none: {} },
    corrects: { status: "PENDING", actorId: userId },
  };
}

export const receiptFields = {
  id: true, createdAt: true, amountSantim: true, lateFeeSantim: true,
  round: { select: { number: true, equb: { select: { name: true } } } },
};