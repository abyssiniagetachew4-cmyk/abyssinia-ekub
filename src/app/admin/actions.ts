"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { moderate, isAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { id } from "@/lib/ekub";
import { connectionFailed } from "@/lib/database-read";

const change = z.object({ target: id, operation: z.enum(["hideListing","restoreListing","endSessions"]), confirm: z.literal("yes") });

export async function administer(_: string, form: FormData) {
  try {
    const actor = await requireUser();
    const input = change.safeParse(Object.fromEntries(form));
    if (!isAdmin(actor.id) || !input.success) return "errors.fields";
    const { target, operation } = input.data;
    if (!await moderate(prisma, actor.id, target, operation)) return "errors.refresh";
    revalidatePath("/admin");
    if (operation !== "endSessions") {
      revalidatePath("/discover");
      revalidatePath("/discover/" + target);
    }
    return "adminDone";
  } catch (error) {
    if (!connectionFailed(error)) throw error;
    return "dbRetry";
  }
}