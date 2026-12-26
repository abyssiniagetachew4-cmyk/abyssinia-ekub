import type { PrismaClient } from "@prisma/client";

export function isAdmin(userId: string, configured = process.env.ADMIN_USER_IDS ?? "") {
  return !!userId && configured.split(",").some(id => id.trim() === userId);
}

export function dashboardPath(userId: string) {
  return isAdmin(userId) ? "/admin" : "/dashboard";
}

export async function moderate(db: PrismaClient, actor: string, target: string, action: "hideListing" | "restoreListing" | "endSessions") {
  if (!isAdmin(actor)) return false;
  if (action === "endSessions") {
    if (isAdmin(target)) return false;
    const result = await db.user.updateMany({
      where: { id: target }, data: { sessionVersion: { increment: 1 }, resetDigest: null, resetExpires: null },
    });
    return result.count === 1;
  }
  const hide = action === "hideListing";
  return db.$transaction(async tx => {
    const result = await tx.equb.updateMany({
      where: { id: target, status: "DRAFT", isPublic: hide, reports: { some: {} },
        ...(!hide && { auditLogs: { some: { action: "ADMIN_HIDE" } } }) },
      data: { isPublic: !hide },
    });
    if (!result.count) return false;
    await tx.auditLog.create({ data: { actorId: actor, equbId: target, action: ["ADMIN_RESTORE","ADMIN_HIDE"][Number(hide)] } });
    return true;
  });
}