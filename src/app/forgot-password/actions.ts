"use server";

import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { credentials } from "@/lib/auth";
import { cookieName } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { issueCode, redeemCode } from "@/lib/recovery";

export async function requestCode(_: string, form: FormData) {
  const email = credentials.shape.email.safeParse(form.get("email"));
  if (!email.success) return "errors.email";
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESET_FROM;
  if (!key || !from) return "noDelivery";
  const t = await getTranslations();
  after(async () => {
    try {
      const code = await issueCode(prisma, email.data);
      if (!code) return;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(10000),
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [email.data], subject: t("resetPass"), text: t("mailBody", { code }) }),
      });
      if (!response.ok) console.error("reset-delivery", response.status);
    } catch {
      console.error("reset-delivery");
    }
  });
  return "codeSent";
}

export async function resetPassword(_: string, form: FormData) {
  const input = credentials.safeParse(Object.fromEntries(form));
  if (!input.success) return input.error.issues[0].message;
  const { email, password } = input.data;
  if (password !== form.get("confirm")) return "passMismatch";
  const code = form.get("code");
  if (typeof code !== "string" || !/^[\w-]{24}$/.test(code.trim())) return "badCode";
  try {
    if (!await redeemCode(prisma, email, code.trim(), password)) return "badCode";
  } catch {
    return "dbRetry";
  }
  (await cookies()).set(cookieName, "", { secure: true, httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return "resetDone";
}