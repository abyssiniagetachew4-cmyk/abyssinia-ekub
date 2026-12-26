"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { profileDetails } from "@/lib/profile";
import { normalizeEvidence } from "@/lib/evidence";
import { connectionFailed } from "@/lib/database-read";

export async function saveProfile(_: string, form: FormData) {
  try {
    const user = await requireUser();
    const details = profileDetails.safeParse(Object.fromEntries(form));
    if (!details.success) return details.error.issues[0].message;
    const { name, phone } = details.data;
    const photo = form.get("photo");
    let avatar: Uint8Array<ArrayBuffer> | null | undefined;
    if (form.has("remove")) avatar = null;
    else if (photo instanceof File && photo.size) {
      try {
        avatar = await normalizeEvidence(photo, true);
      } catch {
        return "invalidImage";
      }
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { name, phone: phone || null, avatar, avatarKey: avatar ? randomUUID() : avatar },
      select: { id: true },
    });
    revalidatePath("/", "layout");
    return "savedAccount";
  } catch (error) {
    if (!connectionFailed(error)) throw error;
    return "dbRetry";
  }
}