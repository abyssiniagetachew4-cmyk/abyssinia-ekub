"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { id } from "@/lib/ekub";
import { room, snapshot, draw, payout, transfer } from "@/lib/eta";

const options = { timeout: 20000 };

export async function heartbeat(group: string) {
  const actor = (await requireUser()).id;
  if (!id.safeParse(group).success) return null;
  await prisma.membership.updateMany({
    where: { equbId: group, userId: actor, approved: true, equb: { status: "ACTIVE" } },
    data: { seenAt: new Date() },
  });
  const data = await readWithRetry(() => room(prisma, group, actor));
  if (!data?.rounds.length) return null;
  const state = snapshot(data, new Date());
  if (state.due && !state.winner && (!state.missing.length || !state.postponed)) {
    await prisma.$transaction(tx => draw(tx, group, actor, state.round), options);
    const latest = await readWithRetry(() => room(prisma, group, actor));
    return latest?.rounds.length ? snapshot(latest, new Date()) : null;
  }
  return state;
}

const base = z.object({ group: id, round: id });
const action = z.discriminatedUnion("kind", [
  base.extend({ kind: z.literal("fallback"), reason: z.string().trim().min(1).max(300) }),
  base.extend({ kind: z.literal("payout"), guarantor: z.string().trim().min(1).max(120),
    expected: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().nonnegative()) }),
  base.extend({ kind: z.literal("transfer"), share: id, from: id, to: id }),
]);

export async function manage(_: string, form: FormData) {
  const actor = (await requireUser()).id;
  const parsed = action.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "errors.fields";
  const input = parsed.data;
  const { group, round } = input;
  const error = await prisma.$transaction(tx => {
    switch (input.kind) {
      case "fallback": return draw(tx, group, actor, round, input.reason);
      case "payout": return payout(tx, group, actor, round, input.guarantor, input.expected);
      case "transfer": return transfer(tx, group, actor, round, input.share, input.from, input.to);
    }
  }, options);
  revalidatePath("/ekubs/" + group);
  revalidatePath("/dashboard");
  return error;
}
