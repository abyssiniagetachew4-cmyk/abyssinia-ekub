"use server";

import { dashboardPath } from "@/lib/admin";
import { compare, hash } from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { credentials, registration, lifetime, signSession } from "@/lib/auth";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { cookieName } from "@/lib/session";
import { invite, id } from "@/lib/ekub";

function destination(form: FormData, userId: string) {
  const listing = id.safeParse(form.get("listing"));
  if (listing.success) return "/discover/" + listing.data;
  const code = invite.safeParse(form.get("invite"));
  return code.success ? "/invite/" + code.data : dashboardPath(userId);
}

const options = { secure: true, httpOnly: true, sameSite: "lax", path: "/" } as const;

async function startSession(id: string, version: number) {
  (await cookies()).set(cookieName, await signSession(id, version), { ...options, maxAge: lifetime });
}

export async function register(_: string, form: FormData) {
  const result = registration.safeParse(Object.fromEntries(form));
  if (!result.success) return result.error.issues[0].message;
  const { name, email, password } = result.data;
  let userId: string;
  try {
    const user = await prisma.user.create({
      data: { name, email, passwordHash: await hash(password, 12) },
      select: { sessionVersion: true, id: true },
    });
    userId = user.id;
    await startSession(userId, user.sessionVersion);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return "errors.registeredEmail";
    return "errors.registration";
  }
  redirect(destination(form, userId));
}

export async function login(_: string, form: FormData) {
  const result = credentials.safeParse(Object.fromEntries(form));
  if (!result.success) return result.error.issues[0].message;
  const { email, password } = result.data;
  let userId: string;
  try {
    const user = await readWithRetry(() => prisma.user.findUnique({
      where: { email }, select: { sessionVersion: true, id: true, passwordHash: true },
    }));
    if (!user || !(await compare(password, user.passwordHash)))
      return "errors.credentials";
    userId = user.id;
    await startSession(userId, user.sessionVersion);
  } catch {
    return "errors.signIn";
  }
  redirect(destination(form, userId));
}

export async function logout() {
  (await cookies()).set(cookieName, "", { ...options, maxAge: 0 });
  redirect("/login");
}
