import { cache } from "react";
import { readWithRetry } from "./database-read";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { sessionClaims } from "./auth";

export const cookieName = "__Host-equb";

export const currentUser = cache(async function currentUser() {
  const claims = await sessionClaims((await cookies()).get(cookieName)?.value);
  if (!claims) return null;
  return readWithRetry(() => prisma.user.findUnique({
    where: { id: claims.sub, sessionVersion: claims.version },
    select: { id: true, name: true, email: true, avatarKey: true },
  }));
});

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
