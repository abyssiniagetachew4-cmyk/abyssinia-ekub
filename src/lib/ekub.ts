import { z } from "zod";
import type { Prisma } from "@prisma/client";

export const invite = z.string().regex(/^[a-f0-9]{48}$/);
export const id = z.string().cuid();
const shares = z.string().regex(/^[1-9]\d{0,2}$/, "errors.shares").transform(Number);
export const money = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/, "errors.precision")
  .transform(value => {
    const [whole, fraction = ""] = value.split(".");
    return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  }).pipe(z.number().max(2147483647, "errors.maximum"));

export const settings = z.object({
  isPublic: z.enum(["private", "public"]).default("private").transform(value => value === "public"),
  description: z.string().trim().max(500).default(""),
  maxShares: z.string().regex(/^\d{1,4}$/).default("100").transform(Number).pipe(z.number().min(2).max(9999)),
  name: z.string().trim().min(1, "errors.groupName").max(100),
  amountSantim: money.refine(n => n > 0, "errors.amount"),
  lateFeeSantim: money,
  frequency: z.enum(["WEEKLY", "MONTHLY"]),
  startDate: z.iso.date().transform(value => new Date(value)),
  drawTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("18:00"),
  ownShares: z.union([z.literal("0").transform(() => 0), shares]),
}).refine(data => !data.isPublic || data.description.length > 0, "errors.descriptionRequired")
  .refine(data => data.ownShares < data.maxShares, "errors.ownCapacity");

export const request = z.object({
  inviteCode: invite,
  accepted: z.literal("on", { error: "errors.accept" }),
  requestedShares: shares,
});

export const publicRequest = request.omit({ inviteCode: true }).extend({ group: id });
const optionalMoney = z.union([z.literal("").transform(() => undefined), money]).optional();
export const filters = z.object({
  q: z.string().trim().max(100).optional(),
  min: optionalMoney, max: optionalMoney,
  frequency: z.enum(["", "WEEKLY", "MONTHLY"]).optional(),
}).refine(v => v.min === undefined || v.max === undefined || v.min <= v.max);

export function approvalScope(organizerId: string, membershipId: string) {
  return {
    id: membershipId, approved: false, rulesAcceptedAt: { not: null },
    equb: { organizerId, status: "DRAFT" as const },
  };
}

type Tx = Prisma.TransactionClient;
export function freeShares(group: { maxShares: number; memberships: { _count: { shares: number } }[] }) {
  return Math.max(0, group.maxShares - group.memberships.reduce((sum, m) => sum + m._count.shares, 0));
}

export const capacityFields = {
  maxShares: true, memberships: { select: { _count: { select: { shares: true } } } },
} as const;

export const publicDraft = { isPublic: true, status: "DRAFT" } as const;

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0];
}

export async function browse(tx: Tx, filter: z.output<typeof filters>) {
  const search = filter.q?.replace(/[\\%_]/g, "\\$&");
  const groups = await tx.equb.findMany({
    where: {
      ...publicDraft,
      frequency: filter.frequency || undefined,
      amountSantim: { gte: filter.min, lte: filter.max },
      ...(search && { OR: [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ] }),
    },
    select: {
      id: true, name: true, description: true, amountSantim: true, frequency: true,
      startDate: true, organizer: { select: { name: true } }, ...capacityFields,
    },
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
  });
  return groups.flatMap(g => {
    const free = freeShares(g);
    return free ? [{
      id: g.id, name: g.name, description: g.description, amountSantim: g.amountSantim,
      frequency: g.frequency, startDate: g.startDate, organizer: firstName(g.organizer.name), free,
    }] : [];
  });
}

type Join = z.output<typeof request> | z.output<typeof publicRequest>;

export async function requestMembership(tx: Tx, actor: string, input: Join) {
  const group = await tx.equb.findFirst({
    where: {
      status: "DRAFT", organizerId: { not: actor },
      ...("group" in input ? { id: input.group, isPublic: true } : { inviteCode: input.inviteCode }),
    },
    select: { id: true },
  });
  if (!group) return "errors.alreadyJoined";
  const locked = await tx.equb.updateMany({
    where: { id: group.id, status: "DRAFT" }, data: { status: "DRAFT" },
  });
  if (!locked.count) return "errors.alreadyJoined";
  const current = await tx.equb.findUniqueOrThrow({ where: { id: group.id }, select: capacityFields });
  if (input.requestedShares > freeShares(current)) return "errors.capacity";
  const now = new Date();
  const allowed = await tx.user.updateMany({
    where: { id: actor, OR: [{ discoveryAt: null }, { discoveryAt: { lte: new Date(+now - 30000) } }] },
    data: { discoveryAt: now },
  });
  if (!allowed.count) return "errors.slowDown";
  await tx.membership.create({ data: {
    equbId: group.id, userId: actor, requestedShares: input.requestedShares, rulesAcceptedAt: now,
  } });
  return "";
}

// All roster changes serialize on this group row, including start and departure.
export async function decide(tx: Tx, actor: string, key: string, approve: boolean) {
  const locked = await tx.equb.updateMany({
    where: { organizerId: actor, status: "DRAFT", memberships: { some: { id: key } } },
    data: { status: "DRAFT" },
  });
  if (!locked.count) return { error: "errors.approval" };
  const member = await tx.membership.findFirst({
    where: approvalScope(actor, key), select: { equbId: true, requestedShares: true, userId: true,
      equb: { select: capacityFields } },
  });
  if (!member) return { error: "errors.approval" };
  if (approve) {
    if (member.requestedShares > freeShares(member.equb)) return { error: "errors.capacity" };
    await tx.membership.update({ where: { id: key }, data: { approved: true } });
    await tx.share.createMany({
      data: Array.from({ length: member.requestedShares }, () => ({ membershipId: key })),
    });
  } else {
    await tx.membership.delete({ where: { id: key } });
    await tx.auditLog.create({ data: { equbId: member.equbId, actorId: actor, action: "JOIN_REJECTED",
      details: { userId: member.userId, requestedShares: member.requestedShares } } });
  }
  return { group: member.equbId };
}

export async function reportGroup(tx: Tx, actor: string, group: string) {
  const target = await tx.equb.findFirst({
    where: { id: group, ...publicDraft, organizerId: { not: actor } }, select: { id: true },
  });
  if (!target) return "errors.reportUnavailable";
  await tx.report.create({ data: { equbId: group, reporterId: actor } });
  return "";
}
