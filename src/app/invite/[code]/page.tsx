import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { currentUser } from "@/lib/session";
import { invite, freeShares, capacityFields, firstName } from "@/lib/ekub";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import Rules, { ruleFields } from "@/app/rules";
import AuthForm from "@/app/auth-form";
import Submit from "@/app/submit";
import { join } from "@/app/ekub-actions";

export async function generateMetadata() {
  const t = await getTranslations();
  return { title: t("invitation"), robots: { index: false }, referrer: "no-referrer" } as const;
}

export default async function Invitation({ params, searchParams }: PageProps<"/invite/[code]">) {
  const t = await getTranslations();
  const code = invite.safeParse((await params).code);
  if (!code.success) return <p>{t("invalidInvite")}</p>;
  const user = await currentUser();
  if (!user) return <div>
    <p>{t("inviteLogin")}</p>
    <AuthForm key={String((await searchParams).register === "1")} signup={(await searchParams).register === "1"} invite={code.data}/>
  </div>;
  const group = await readWithRetry(() => prisma.equb.findUnique({
    where: { inviteCode: code.data, status: "DRAFT" },
    select: { ...ruleFields, ...capacityFields, organizerId: true, organizer: { select: { name: true } } },
  }));
  const member = group && await readWithRetry(() => prisma.membership.findFirst({
    where: { userId: user.id, equb: { inviteCode: code.data } }, select: { id: true },
  }));
  const free = group ? freeShares(group) : 0;
  return <div>
    <Link href="/dashboard">{t("back")}</Link>
    {!group ? <p>{t("inviteClosed")}</p> : <>
      <Rules group={group}/>
      <p>{t("host", { name: firstName(group.organizer.name) })}</p>
      <p>{t("safetyNotice")}</p>
      <p>{t("freeShares", { count: free })}</p>
      {group.organizerId === user.id || member ?
        <p>{t("existing")}</p> :
        !free ? <p>{t("listingClosed")}</p> :
        <Submit action={join} label={t("join")}>
          <input type="hidden" name="inviteCode" value={code.data}/>
          <label>{t("requested")}<input required type="number" name="requestedShares" min="1" max={Math.min(999,free)} defaultValue="1"/></label>
          <label><input required type="checkbox" name="accepted"/> {t("accept")}</label>
        </Submit>}
    </>}
  </div>;
}
