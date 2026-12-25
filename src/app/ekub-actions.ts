"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { settings, request, id, publicRequest, requestMembership, decide, reportGroup } from "@/lib/ekub";

export async function createEkub(_: string, form: FormData) {
  const user = await requireUser();
  const parsed = settings.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  const { ownShares, ...rules } = parsed.data;
  const group = await prisma.equb.create({
    data: {
      ...rules, organizerId: user.id, inviteCode: randomBytes(24).toString("hex"),
      memberships: ownShares ? { create: {
        userId: user.id, approved: true, requestedShares: ownShares,
        rulesAcceptedAt: new Date(),
        shares: { create: Array.from({ length: ownShares }, () => ({})) },
      } } : undefined,
    },
    select: { id: true },
  });
  revalidatePath("/dashboard");
  revalidatePath("/discover");
  redirect("/ekubs/" + group.id);
}

const options = { timeout: 20000 };

export async function join(_: string, form: FormData) {
  const user = await requireUser();
  const schema = form.has("group") ? publicRequest : request;
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  try {
    const error = await prisma.$transaction(tx => requestMembership(tx, user.id, parsed.data), options);
    if (error) return error;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return "errors.alreadyJoined";
    throw error;
  }
  revalidatePath("/dashboard");
  revalidatePath("/discover");
  redirect("/dashboard");
}

async function review(form: FormData, allow: boolean) {
  const user = await requireUser();
  const key = id.safeParse(form.get("membership"));
  if (!key.success) return "errors.request";
  const result = await prisma.$transaction(tx => decide(tx, user.id, key.data, allow), options);
  if (result.error) return result.error;
  revalidatePath("/ekubs/" + result.group);
  revalidatePath("/dashboard");
  revalidatePath("/discover");
  return "";
}

export async function approve(_: string, form: FormData) {
  return review(form, true);
}

export async function reject(_: string, form: FormData) {
  return review(form, false);
}

export async function report(_: string, form: FormData) {
  const user = await requireUser();
  const key = id.safeParse(form.get("group"));
  if (!key.success) return "errors.group";
  try {
    const error = await prisma.$transaction(tx => reportGroup(tx, user.id, key.data), options);
    if (error) return error;
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
  }
  revalidatePath("/discover");
  revalidatePath("/discover/" + key.data);
  return "";
}

export async function leave(_: string, form: FormData) {
  const user = await requireUser();
  const key = id.safeParse(form.get("membership"));
  if (!key.success) return "errors.membership";
  const left = await prisma.$transaction(async tx => {
    const locked = await tx.equb.updateMany({
      where: { status: "DRAFT", memberships: { some: { id: key.data, userId: user.id } } },
      data: { status: "DRAFT" },
    });
    if (!locked.count) return false;
    const member = await tx.membership.findFirst({
      where: { id: key.data, userId: user.id, equb: { status: "DRAFT" } },
    });
    if (!member || (form.has("withdraw") && member.approved)) return false;
    await tx.share.deleteMany({ where: { membershipId: member.id } });
    await tx.membership.delete({ where: { id: member.id } });
    return true;
  }, options);
  revalidatePath("/discover");
  if (!left) return "errors.started";
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
