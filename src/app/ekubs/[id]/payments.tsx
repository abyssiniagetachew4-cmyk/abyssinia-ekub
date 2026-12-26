import { getUi } from "@/i18n/ui";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { charge } from "@/lib/rounds";
import { pay } from "@/app/round-actions";
import Submit from "@/app/submit";

type Props = { groupId: string; userId: string; organizer: boolean };

export default async function Payments({ groupId, userId, organizer }: Props) {
  const { t, format, etb } = await getUi();
  const group = await readWithRetry(() => prisma.equb.findFirst({
    where: { id: groupId, status: "ACTIVE", ...(organizer ? { organizerId: userId } :
      { memberships: { some: { userId, approved: true } } }) },
    select: {
      amountSantim: true, lateFeeSantim: true,
      rounds: {
        orderBy: { number: "asc" },
        select: { id: true, number: true, dueDate: true, payout: { select: { id: true } } },
      },
    },
  }));
  const round = group?.rounds.find(r => !r.payout);
  if (!group || !round) return <p>{t("noRound")}</p>;
  const shares = await readWithRetry(() => prisma.share.findMany({
    where: { membership: { equbId: groupId, approved: true,
      ...(organizer ? { equb: { organizerId: userId } } : { userId }) } },
    orderBy: [{ membershipId: "asc" }, { id: "asc" }],
    select: {
      id: true, membership: { select: { userId: true, user: { select: { name: true } } } },
      contributions: {
        where: { roundId: round.id }, orderBy: { createdAt: "asc" },
        select: { id: true, actorId: true, evidence: { select: { contributionId: true } }, correctsId: true, status: true, reference: true, createdAt: true, amountSantim: true,
          lateFeeSantim: true, corrections: { select: { id: true } } },
      },
    },
  }));
  const due = charge(group, round.dueDate, new Date());
  const confirmed = shares.filter(s => s.contributions.some(c => !c.corrections.length && c.status === "CONFIRMED"));
  return <>
    <details>
      <summary>{t("schedule", { count: group.rounds.length })}</summary>
      {group.rounds.map(r => <p key={r.id}>{t("round")} {r.number} · {format.dateTime(r.dueDate, { dateStyle: "medium" })} {r.id === round.id && t("open")}</p>)}
    </details>
    <h2>{t("roundPayments", { number: round.number })}</h2>
    <p>{t("due", { date: format.dateTime(round.dueDate, { dateStyle: "medium" }) })}</p>
    <p>{t("cost", { amount: etb(due.total), fee: etb(due.lateFeeSantim) })}</p>
    <p>{organizer ? t("group") : t("mine")} · {t("confirmedCount", { paid: confirmed.length, count: shares.length })}</p>
    <progress aria-label={t("collectionProgress")} value={confirmed.length} max={Math.max(1, shares.length)}/>
    {shares.map(share => {
      const head = share.contributions.find(c => !c.corrections.length);
      const fields = <>
        <input type="hidden" name="group" value={groupId}/>
        <input type="hidden" name="round" value={round.id}/>
        <input type="hidden" name="share" value={share.id}/>
        <input type="hidden" name="previous" value={head?.id ?? ""}/>
      </>;
      return <article key={share.id}>
        <b>{share.membership.user.name} · {t("share", { id: share.id.slice(-8) })}</b>
        {head ? <>
          <p><b data-status={head.status}>{t(head.status)}</b> · {etb(head.amountSantim + head.lateFeeSantim)}</p>
          <p>{t("late", { amount: etb(head.lateFeeSantim) })}</p>
          {head.status === "CONFIRMED" && (organizer || share.contributions.some(c => c.id === head.correctsId && c.actorId === userId)) && <p><a href={"/receipts/" + head.id}>{t("receipt")}</a></p>}
          {head.reference && <p>{t("reference", { value: head.reference })}</p>}
          {share.contributions.map(c => c.evidence && (organizer || c.actorId === userId) &&
            <p key={c.id}><a href={"/evidence/" + c.id} target="_blank" rel="noreferrer">
              {t("viewImage")} · {format.dateTime(c.createdAt, { dateStyle: "medium", timeStyle: "medium" })}
            </a></p>)}
          <details><summary>{t("paymentHistory")}</summary>
            {share.contributions.map(c => <p key={c.id}>
              {format.dateTime(c.createdAt, { dateStyle: "medium", timeStyle: "medium" })} · {t(c.status)} · {etb(c.amountSantim + c.lateFeeSantim)} {c.reference}
            </p>)}
          </details>
        </> : <p>{t("noSubmission")}</p>}
        {share.membership.userId === userId && (!head || head.status === "REJECTED") &&
          <Submit action={pay} label={head ? t("resubmit") : t("submit")}>
            {fields}<input type="hidden" name="status" value="PENDING"/>
            <label>{t("paymentReference")}<input name="reference" maxLength={120}/></label>
            <label>{t("attachImage")}<input type="file" name="evidence" accept="image/png,image/jpeg"/></label>
            <small>{t("paymentHint")}</small>
          </Submit>}
        {organizer && head?.status === "PENDING" && <>
          <Submit action={pay} label={t("confirm")}>{fields}<input type="hidden" name="status" value="CONFIRMED"/></Submit>
          <Submit action={pay} label={t("reject")}>{fields}<input type="hidden" name="status" value="REJECTED"/></Submit>
        </>}
        {organizer && head?.status === "CONFIRMED" && <details>
          <summary>{t("correct")}</summary>
          <p>{t("correctHint")}</p>
          <Submit action={pay} label={t("reverse")}>{fields}<input type="hidden" name="status" value="REJECTED"/></Submit>
        </details>}
      </article>;
    })}
  </>;
}
