import { getUi } from "@/i18n/ui";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { id } from "@/lib/ekub";
import Rules, { ruleFields } from "@/app/rules";
import { approve, reject, leave } from "@/app/ekub-actions";
import Submit from "@/app/submit";
import InvitationLink from "./invitation-link";
import { start } from "@/app/round-actions";
import Payments from "./payments";
import Eta from "./eta";

export async function generateMetadata() {
  const t = await getTranslations();
  return { title: t("details") };
}

export default async function Group({ params }: PageProps<"/ekubs/[id]">) {
  const { t, etb } = await getUi();
  const user = await requireUser();
  const key = id.safeParse((await params).id);
  if (!key.success) notFound();
  const group = await readWithRetry(() => prisma.equb.findFirst({
    where: { id: key.data, OR: [
      { organizerId: user.id },
      { memberships: { some: { userId: user.id, approved: true } } },
    ] },
    select: { ...ruleFields, organizerId: true, status: true, isPublic: true, maxShares: true, description: true,
      memberships: { where: { approved: true }, select: {
        id: true, userId: true, _count: { select: { shares: true } },
      } },
    },
  }));
  if (!group) notFound();
  const mine = group.memberships.find(m => m.userId === user.id);
  const total = group.memberships.reduce((sum,m) => sum + m._count.shares, 0);
  const draft = group.status === "DRAFT";
  const admin = group.organizerId === user.id && await readWithRetry(() => prisma.equb.findUnique({
    where: { id: key.data, organizerId: user.id },
    select: { inviteCode: true, memberships: {
      select: { id: true, approved: true, requestedShares: true,
        user: { select: { name: true, email: true } }, _count: { select: { shares: true } } },
      orderBy: { approved: "asc" },
    } },
  }));

  return <div className="detail">
    <Link href="/dashboard">{t("back")}</Link>
    <div className="detailTop">
    <div>
    <Rules group={group}/>
    <p>{group.description}</p>
    <p>{group.isPublic ? t("publicGroup") : t("privateGroup")} · {t("shareLimit")} · {group.maxShares}</p>
    {draft && <p>{t("freeShares", { count: group.maxShares - total })}</p>}
    </div>
    <article className="landscape">
      <strong>{t("target", { amount: etb(total * group.amountSantim) })}</strong>
      <p>{t("totals", { members: group.memberships.length, count: total })}</p>
      <p>{t("mine")} · {mine?._count.shares ?? 0} · {draft ? t("draft") : t("locked")}</p>
    </article>
    </div>
    <div className="workspace">
    <div>
    {draft && admin && <Submit action={start} label={t("start")}>
      <input type="hidden" name="group" value={key.data}/>
      <p>{t("startHint")}</p>
    </Submit>}
    {!draft && <Eta group={key.data} actor={user.id} weekly={group.frequency === "WEEKLY"}/>}
    {draft && admin && <InvitationLink code={admin.inviteCode}/>}
    {draft && mine && <Submit action={leave} label={admin ? t("release") : t("leave")}>
      <input type="hidden" name="membership" value={mine.id}/>
    </Submit>}
    </div>
    <div>
    {group.status === "ACTIVE" && <Payments groupId={key.data} userId={user.id} organizer={!!admin}/>}
    {admin && <>
      <h2>{t("members")}</h2>
      {!admin.memberships.length && <p>{t("shareInvite")}</p>}
      {admin.memberships.map(m => <article key={m.id}>
        <b>{m.user.name}</b> · {m.user.email}
        <p>{m.approved ? t("approved", { count: m._count.shares }) : draft ? t("pendingShares", { count: m.requestedShares }) : t("inactive")}</p>
        {!m.approved && draft && <Submit action={approve} label={t("approve")}>
          <input type="hidden" name="membership" value={m.id}/>
        </Submit>}
        {!m.approved && draft && <Submit action={reject} label={t("rejectRequest")}>
          <input type="hidden" name="membership" value={m.id}/>
        </Submit>}
      </article>)}
    </>}
    </div>
    </div>
  </div>;
}
