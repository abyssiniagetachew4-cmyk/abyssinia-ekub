import type { Prisma, PaymentStatus } from "@prisma/client";

export function dashboardQuery(userId: string) {
  const mine = { userId, approved: true };
  const owner = { organizerId: userId };
  return {
    where: { OR: [owner, { memberships: { some: mine } }] },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, name: true, organizerId: true, status: true, frequency: true,
      amountSantim: true, lateFeeSantim: true, drawTime: true,
      memberships: {
        where: { approved: true, OR: [{ userId }, { equb: owner }] },
        orderBy: { id: "asc" },
        select: {
          userId: true, user: { select: { name: true } },
          shares: { select: { id: true } },
        },
      },
      rounds: {
        orderBy: { number: "asc" },
        select: {
          id: true, number: true, dueDate: true, postponedAt: true,
          winnerName: true, winnerUserId: true, drawnAt: true,
          payout: { select: { amountSantim: true } },
          contributions: {
            where: {
              round: { payout: null }, corrections: { none: {} },
              OR: [{ round: { equb: owner } }, { share: { membership: mine } }],
            },
            select: { status: true, shareId: true, amountSantim: true, lateFeeSantim: true },
          },
          debts: {
            where: { OR: [
              { round: { equb: owner } }, { round: { winnerUserId: userId } },
              { share: { membership: mine } },
            ] },
            select: {
              id: true, amountSantim: true, settlements: { select: { amountSantim: true } },
              share: { select: { membership: { select: { userId: true, user: { select: { name: true } } } } } },
            },
          },
        },
      },
    },
  } satisfies Prisma.EqubFindManyArgs;
}

export function pendingQuery(userId: string) {
  return {
    where: { userId, approved: false, equb: { status: "DRAFT" } },
    select: { id: true, requestedShares: true, equb: { select: { name: true } } },
  } satisfies Prisma.MembershipFindManyArgs;
}

type Payment = { status: PaymentStatus; amountSantim: number; lateFeeSantim: number };
export function paymentSummary(entries: (Payment | undefined)[], price: number) {
  let collected = 0, paid = 0, pending = 0, rejected = 0;
  for (const entry of entries) {
    if (entry?.status === "CONFIRMED") {
      paid++;
      collected += entry.amountSantim + entry.lateFeeSantim;
    } else if (entry?.status === "PENDING") pending++;
    else if (entry?.status === "REJECTED") rejected++;
  }
  const unpaid = entries.length - paid - pending;
  return { paid, pending, rejected, unpaid, collected, due: unpaid * price };
}

const day = 86400000;
export function reminders(now: Date, due: Date, draw: Date, drawn: boolean, unpaid: number, rejected: number) {
  const days = Math.floor(due.getTime() / day) - Math.floor((now.getTime() + 3 * 3600000) / day);
  const untilDraw = draw.getTime() - now.getTime();
  return {
    late: unpaid > 0 && days < 0,
    soon: unpaid > 0 && days >= 0 && days <= 3,
    rejected: rejected > 0,
    draw: !drawn && untilDraw > 0 && untilDraw <= day,
  };
}

type Balance = { debtor: string; creditor: string | null; amount: number };
export function balances(rows: Balance[], userId: string) {
  let outstanding = 0, owe = 0, owed = 0;
  for (const row of rows) {
    outstanding += row.amount;
    if (row.debtor === userId) owe += row.amount;
    if (row.creditor === userId) owed += row.amount;
  }
  return { outstanding, owe, owed };
}
