import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { verifySession } from "./auth";

export const cookieName = "__Host-equb";

export async function currentUser() {
  const id = await verifySession((await cookies()).get(cookieName)?.value);
  if (!id) return null;
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true },
  });
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
