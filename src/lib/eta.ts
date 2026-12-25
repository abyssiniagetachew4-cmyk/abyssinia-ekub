import { randomInt } from "node:crypto";
import type { Prisma, PaymentStatus } from "@prisma/client";

type Tx = Prisma.TransactionClient;

export function drawAt(day: Date, time: string) {
  return new Date(day.toISOString().slice(0,10) + "T" + time + ":00+03:00");
}

export function online(seen: Date | null, now: Date) {
  return !!seen && now.getTime() - seen.getTime() <= 30000;
}

export function standing(states: (PaymentStatus | undefined)[]) {
  if (states.length && states.every(s => s === "CONFIRMED")) return "Paid";
  return states.some(s => s === "PENDING") ? "Pending" : "Unpaid";
}

export function access(group: string, actor: string) {
  return { id: group, status: "ACTIVE" as const, OR: [
    { organizerId: actor }, { memberships: { some: { userId: actor, approved: true } } },
  ] };
}

export async function room(tx: Tx, group: string, actor: string) {
  return tx.equb.findFirst({
    where: access(group, actor),
    select: {
      organizerId: true, drawTime: true, amountSantim: true,
      memberships: { where: { approved: true }, orderBy: { id: "asc" }, select: {
        id: true, userId: true, seenAt: true, user: { select: { name: true } },
        shares: { orderBy: { id: "asc" }, select: { id: true, wonRound: { select: { id: true } } } },
      } },
      rounds: { where: { payout: null }, take: 1, orderBy: { number: "asc" }, select: {
        id: true, number: true, dueDate: true, postponedAt: true, drawnAt: true,
        fallbackReason: true, winnerName: true, winnerUserId: true, winnerShareId: true,
        contributions: { where: { corrections: { none: {} } }, select: {
          id: true, shareId: true, amountSantim: true, lateFeeSantim: true, status: true,
        } },
      } },
    },
  });
}

type Room = NonNullable<Awaited<ReturnType<typeof room>>>;
// The room query already restricts the roster to approved members.
export function eligibleShares(memberships: Room["memberships"]) {
  return memberships.flatMap(m => m.shares.filter(s => !s.wonRound)
    .map(s => ({ shareId: s.id, userId: m.userId, name: m.user.name })));
}

export function snapshot(data: Room, now: Date) {
  const round = data.rounds[0];
  const payments = new Map(round.contributions.map(c => [c.shareId, c.status]));
  const members = data.memberships.map(m => ({
    id: m.id, name: m.user.name, present: online(m.seenAt, now),
    status: standing(m.shares.map(s => payments.get(s.id))),
    paid: m.shares.filter(s => payments.get(s.id) === "CONFIRMED").length,
    total: m.shares.length,
  }));
  return {
    members, missing: members.filter(m => !m.present).map(m => m.name),
    due: now >= drawAt(round.dueDate, data.drawTime),
    postponed: !!round.postponedAt,
    fallback: !!round.postponedAt && now.getTime() >= round.postponedAt.getTime() + 30000,
    round: round.id, winner: round.winnerName,
    revision: round.contributions.map(c => c.id).sort().join(","),
  };
}

// Serialize draws, payouts and transfers on the same row as payment writes.
async function lock(tx: Tx, group: string, actor: string, admin = true) {
  const result = await tx.equb.updateMany({
    where: { ...access(group, actor), ...(admin ? { organizerId: actor } : {}) },
    data: { status: "ACTIVE" },
  });
  return result.count > 0;
}

export async function draw(tx: Tx, group: string, actor: string, roundId: string, reason?: string) {
  if (!(await lock(tx, group, actor, reason !== undefined))) return "errors.denied";
  const data = await room(tx, group, actor);
  const round = data?.rounds[0];
  if (!data || !round || round.id !== roundId || round.drawnAt) return "errors.drawClosed";
  const now = new Date();
  const state = snapshot(data, now);
  if (!state.due) return "errors.tooEarly";
  if (state.missing.length && !round.postponedAt) {
    await tx.round.update({ where: { id: roundId }, data: { postponedAt: now } });
    await tx.auditLog.create({ data: { equbId: group, actorId: actor, action: "POSTPONED",
      details: { roundId, missing: state.missing } } });
    return "errors.postponed";
  }
  if (state.missing.length && (!state.fallback || !reason?.trim())) return "errors.waiting";
  const eligible = eligibleShares(data.memberships);
  if (!eligible.length) return "errors.empty";
  const winner = eligible[randomInt(eligible.length)];
  const fallbackReason = state.missing.length ? reason!.trim() : null;
  await tx.round.update({ where: { id: roundId, drawnAt: null }, data: {
    winnerShareId: winner.shareId, winnerUserId: winner.userId, winnerName: winner.name,
    drawnAt: now, fallbackReason,
  } });
  await tx.auditLog.create({ data: { equbId: group, actorId: actor, action: "ETA",
    createdAt: now, details: { roundId, eligible, winner, fallbackReason, members: state.members } } });
  return "";
}

type Balance = { amountSantim: number; settlements: { amountSantim: number }[] };
export function remaining(debt: Balance) {
  return debt.amountSantim - debt.settlements.reduce((sum,s) => sum + s.amountSantim, 0);
}

type Arrear = Balance & { id: string; round: { winnerName: string | null; number: number } };
export function allocate(collected: number, debts: Arrear[]) {
  let net = collected;
  const deductions = [];
  for (const debt of debts) {
    const amountSantim = Math.min(remaining(debt), net);
    if (amountSantim <= 0) continue;
    net -= amountSantim;
    deductions.push({ debtId: debt.id, amountSantim, name: debt.round.winnerName, number: debt.round.number });
  }
  return { collected, net, deductions };
}

export async function preview(tx: Tx, group: string, data: Room) {
  const round = data.rounds[0];
  const winner = round.winnerUserId;
  if (!winner) return null;
  const debts = await tx.debt.findMany({
    where: { round: { equbId: group, number: { lt: round.number } },
      share: { membership: { equbId: group, userId: winner } } },
    include: { settlements: true, round: { select: { winnerName: true, number: true } } },
    orderBy: [{ round: { number: "asc" } }, { id: "asc" }],
  });
  const paid = round.contributions.filter(c => c.status === "CONFIRMED");
  const collected = paid.reduce((sum,c) => sum + c.amountSantim + c.lateFeeSantim, 0);
  const ids = new Set(paid.map(c => c.shareId));
  const short = data.memberships.filter(m => m.userId !== winner)
    .flatMap(m => m.shares.filter(s => !ids.has(s.id)).map(s => ({
      shareId: s.id, amountSantim: data.amountSantim, name: m.user.name,
    })));
  return { ...allocate(collected, debts), short };
}

export async function payout(tx: Tx, group: string, actor: string, roundId: string, guarantor: string, expected: number) {
  if (!guarantor.trim() || !(await lock(tx, group, actor))) return "errors.guarantor";
  const data = await room(tx, group, actor);
  const round = data?.rounds[0];
  if (!data || !round || round.id !== roundId || !round.drawnAt) return "errors.payout";
  if (round.contributions.some(c => c.status === "PENDING")) return "errors.review";
  const plan = await preview(tx, group, data);
  if (!plan || plan.collected !== expected) return "errors.collection";
  await tx.payout.create({ data: {
    roundId, amountSantim: BigInt(plan.net), guarantorName: guarantor.trim(),
    settlements: { create: plan.deductions.map(({ debtId, amountSantim }) => ({ debtId, amountSantim })) },
  } });
  if (plan.short.length) await tx.debt.createMany({ data: plan.short.map(({ shareId, amountSantim }) =>
    ({ roundId, shareId, amountSantim })) });
  await tx.auditLog.create({ data: { equbId: group, actorId: actor, action: "PAYOUT", details: { roundId, ...plan } } });
  if (!(await tx.round.count({ where: { equbId: group, payout: null } })))
    await tx.equb.update({ where: { id: group }, data: { status: "COMPLETED" } });
  return "";
}

export async function transfer(tx: Tx, group: string, actor: string, roundId: string, share: string, from: string, to: string) {
  if (from === to || !(await lock(tx, group, actor))) return "errors.replacement";
  const data = await room(tx, group, actor);
  const round = data?.rounds[0];
  const source = data?.memberships.find(m => m.id === from);
  if (!round || round.id !== roundId || round.drawnAt || !source?.shares.some(s => s.id === share)
    || !data?.memberships.some(m => m.id === to)) return "errors.transfer";
  await tx.share.update({ where: { id: share, membershipId: from }, data: { membershipId: to } });
  if (source.shares.length === 1)
    await tx.membership.update({ where: { id: from }, data: { approved: false, seenAt: null } });
  await tx.auditLog.create({ data: { equbId: group, actorId: actor, action: "TRANSFER",
    details: { roundId, share, from, to } } });
  return "";
}
