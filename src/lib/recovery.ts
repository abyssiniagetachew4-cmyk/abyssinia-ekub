import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import type { PrismaClient } from "@prisma/client";

const duration = 15 * 60_000;

function digest(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

export async function issueCode(db: PrismaClient, email: string, now = Date.now()) {
  const code = randomBytes(18).toString("base64url");
  const result = await db.user.updateMany({
    where: { email, OR: [
      { resetExpires: null }, { resetExpires: { lte: new Date(now + duration - 60_000) } },
    ] },
    data: { resetDigest: digest(code), resetExpires: new Date(now + duration) },
  });
  return result.count === 1 ? code : null;
}

export async function redeemCode(db: PrismaClient, email: string, code: string, password: string) {
  const match = { email, resetDigest: digest(code) };
  const user = await db.user.findFirst({
    where: { ...match, resetExpires: { gt: new Date() } }, select: { id: true },
  });
  if (!user) return false;
  const passwordHash = await hash(password, 12);
  // Recheck expiry and consume the code atomically, even on concurrent submissions.
  const result = await db.user.updateMany({
    where: { ...match, id: user.id, resetExpires: { gt: new Date() } },
    data: { passwordHash, resetDigest: null, resetExpires: null, sessionVersion: { increment: 1 } },
  });
  return result.count === 1;
}