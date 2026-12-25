"use server";

import { compare, hash } from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { credentials, registration, lifetime, signSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cookieName, requireUser } from "@/lib/session";
import { invite, id } from "@/lib/ekub";

function destination(form: FormData) {
  const listing = id.safeParse(form.get("listing"));
  if (listing.success) return "/discover/" + listing.data;
  const code = invite.safeParse(form.get("invite"));
  return code.success ? "/invite/" + code.data : "/dashboard";
}

const options = { secure: true, httpOnly: true, sameSite: "lax", path: "/" } as const;

async function startSession(id: string) {
  (await cookies()).set(cookieName, await signSession(id), { ...options, maxAge: lifetime });
}

export async function register(_: string, form: FormData) {
  const result = registration.safeParse(Object.fromEntries(form));
  if (!result.success) return result.error.issues[0].message;
  const { name, email, password } = result.data;
  try {
    const user = await prisma.user.create({
      data: { name, email, passwordHash: await hash(password, 12) },
      select: { id: true },
    });
    await startSession(user.id);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return "errors.registeredEmail";
    return "errors.registration";
  }
  redirect(destination(form));
}

export async function login(_: string, form: FormData) {
  const result = credentials.safeParse(Object.fromEntries(form));
  if (!result.success) return result.error.issues[0].message;
  const { email, password } = result.data;
  try {
    const user = await prisma.user.findUnique({
      where: { email }, select: { id: true, passwordHash: true },
    });
    if (!user || !(await compare(password, user.passwordHash)))
      return "errors.credentials";
    await startSession(user.id);
  } catch {
    return "errors.signIn";
  }
  redirect(destination(form));
}

export async function logout() {
  await requireUser();
  (await cookies()).set(cookieName, "", { ...options, maxAge: 0 });
  redirect("/login");
}
