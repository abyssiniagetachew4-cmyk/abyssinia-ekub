"use server";

import { normalizeEvidence } from "@/lib/evidence";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { id } from "@/lib/ekub";
import { startGroup, recordPayment } from "@/lib/rounds";

export async function start(_: string, form: FormData) {
  const user = await requireUser();
  const group = id.safeParse(form.get("group"));
  if (!group.success) return "errors.group";
  const error = await prisma.$transaction(tx => startGroup(tx, group.data, user.id), { timeout: 15000 });
  if (!error) {
    revalidatePath("/discover");
    revalidatePath("/ekubs/" + group.data);
    revalidatePath("/dashboard");
  }
  return error;
}

const payment = z.object({
  group: id, round: id, share: id, previous: id.or(z.literal("")),
  status: z.enum(["PENDING", "CONFIRMED", "REJECTED"]),
  reference: z.string().trim().max(120).optional(),
});

export async function pay(_: string, form: FormData) {
  const user = await requireUser();
  const input = payment.safeParse(Object.fromEntries(form));
  if (!input.success) return "errors.payment";
  const file = form.get("evidence");
  let evidence;
  if (file instanceof File && file.size) {
    if (input.data.status !== "PENDING") return "invalidImage";
    try {
      evidence = await normalizeEvidence(file);
    } catch {
      return "invalidImage";
    }
  }
  const data = { ...input.data, evidence };
  try {
    const error = await prisma.$transaction(tx => recordPayment(tx, user.id, data), { timeout: 15000 });
    if (error) return error;
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    return "errors.changed";
  }
  revalidatePath("/ekubs/" + input.data.group);
  revalidatePath("/dashboard");
  return "";
}
