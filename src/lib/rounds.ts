import type { Frequency, PaymentStatus, Prisma } from "@prisma/client";

export function schedule(start: Date, frequency: Frequency, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const dueDate = new Date(start);
    if (frequency === "WEEKLY") {
      dueDate.setUTCDate(start.getUTCDate() + 7 * i);
    } else {
      // Always anchor to the original day so February cannot shift March.
      dueDate.setUTCMonth(start.getUTCMonth() + i + 1, 0);
      dueDate.setUTCDate(Math.min(start.getUTCDate(), dueDate.getUTCDate()));
    }
    return { number: i + 1, dueDate };
  });
}

export function charge(rules: { amountSantim: number; lateFeeSantim: number }, due: Date, now: Date) {
  // Due dates are calendar dates stored at UTC midnight. Ethiopia is UTC+3.
  const late = now.getTime() >= due.getTime() + 21 * 3600000;
  const lateFeeSantim = late ? rules.lateFeeSantim : 0;
  return { lateFeeSantim, total: rules.amountSantim + lateFeeSantim };
}

export function canSubmit(userId: string, member: { userId: string; approved: boolean; equbId: string }, groupId: string) {
  return member.approved && member.userId === userId && member.equbId === groupId;
}

export function canReview(userId: string, organizerId: string, current: PaymentStatus, next: PaymentStatus) {
  return userId === organizerId && (
    (current === "PENDING" && (next === "CONFIRMED" || next === "REJECTED")) ||
    (current === "CONFIRMED" && next === "REJECTED")
  );
}

export async function startGroup(tx: Prisma.TransactionClient, groupId: string, actorId: string) {
  // Approval and departure take this same row lock before modifying the roster.
  const locked = await tx.equb.updateMany({
    where: { id: groupId, organizerId: actorId, status: "DRAFT" },
    data: { status: "DRAFT" },
  });
  if (!locked.count) return "errors.organizer";
  const group = await tx.equb.findUniqueOrThrow({
    where: { id: groupId },
    select: { frequency: true, startDate: true, memberships: {
      where: { approved: true, shares: { some: {} } },
      select: { _count: { select: { shares: true } } },
    } },
  });
  if (group.memberships.length < 2) return "errors.minimum";
  const count = group.memberships.reduce((sum, m) => sum + m._count.shares, 0);
  await tx.equb.update({
    where: { id: groupId },
    data: { status: "ACTIVE", rounds: { createMany: {
      data: schedule(group.startDate, group.frequency, count),
    } } },
  });
  return "";
}

export type PaymentInput = {
  group: string; round: string; share: string; previous: string;
  status: PaymentStatus; reference?: string; evidence?: Uint8Array<ArrayBuffer>;
};

export async function recordPayment(tx: Prisma.TransactionClient, actorId: string, input: PaymentInput) {
  const { group, round, share, status, previous } = input;
  const locked = await tx.equb.updateMany({
    where: { id: group, status: "ACTIVE", OR: [
      { organizerId: actorId }, { memberships: { some: { userId: actorId, approved: true } } },
    ] },
    data: { status: "ACTIVE" },
  });
  if (!locked.count) return "errors.round";
  const current = await tx.round.findFirst({
    where: { equbId: group, payout: null, equb: {
      status: "ACTIVE", OR: [
        { organizerId: actorId },
        { memberships: { some: { userId: actorId, approved: true } } },
      ],
    } },
    orderBy: { number: "asc" },
    select: { id: true, dueDate: true, equb: { select: {
      organizerId: true, amountSantim: true, lateFeeSantim: true,
    } } },
  });
  if (!current || current.id !== round) return "errors.round";
  const owner = await tx.share.findFirst({
    where: { id: share, membership: { equbId: group, approved: true,
      ...(status === "PENDING" ? { userId: actorId } : { equb: { organizerId: actorId } }),
    } },
    select: { membership: { select: { userId: true, equbId: true, approved: true } } },
  });
  if (!owner) return "errors.share";
  const head = await tx.contribution.findFirst({
    where: { shareId: share, roundId: round, corrections: { none: {} } },
  });
  if ((head?.id ?? "") !== previous) return "errors.refresh";
  const createdAt = new Date();
  const base = { actorId, createdAt, shareId: share, roundId: round, status, correctsId: head?.id };
  if (status === "PENDING") {
    if (!canSubmit(actorId, owner.membership, group) || (head && head.status !== "REJECTED"))
      return "errors.duplicate";
    const { lateFeeSantim } = charge(current.equb, current.dueDate, createdAt);
    await tx.contribution.create({ data: {
      ...base, amountSantim: current.equb.amountSantim, lateFeeSantim, reference: input.reference || null,
      evidence: input.evidence ? { create: { image: input.evidence } } : undefined,
    } });
  } else {
    if (!head || !canReview(actorId, current.equb.organizerId, head.status, status))
      return "errors.unavailable";
    await tx.contribution.create({ data: {
      ...base, amountSantim: head.amountSantim, lateFeeSantim: head.lateFeeSantim, reference: head.reference,
    } });
  }
  return "";
}
