import { getUi } from "@/i18n/ui";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { preview, remaining, room, snapshot } from "@/lib/eta";
import { manage } from "@/app/eta-actions";
import Submit from "@/app/submit";
import WinnerReveal from "./winner-reveal";
import Presence from "./presence";

type Props = { group: string; actor: string; weekly: boolean };

export default async function Eta({ group, actor, weekly }: Props) {
  const { t, format, etb } = await getUi();
  const label = weekly ? t("week") : t("round");
  const [data, history] = await Promise.all([
    readWithRetry(() => room(prisma, group, actor)),
    readWithRetry(() => prisma.round.findMany({
      where: { equbId: group, payout: { isNot: null }, equb: { OR: [
        { organizerId: actor }, { memberships: { some: { userId: actor, approved: true } } },
      ] } },
      orderBy: { number: "asc" },
      select: {
        number: true, winnerShareId: true, winnerName: true, fallbackReason: true, drawnAt: true,
        payout: { select: { amountSantim: true, settlements: { select: {
          amountSantim: true, debt: { select: { round: { select: { number: true, winnerName: true } } } },
        } } } },
        debts: { include: { settlements: true, share: { select: {
          membership: { select: { user: { select: { name: true } } } },
        } } } },
      },
    })),
  ]);
  const round = data?.rounds[0];
  const admin = data?.organizerId === actor;
  const plan = data && round?.winnerUserId ? await readWithRetry(() => preview(prisma, group, data)) : null;
  const common = <>
    <input type="hidden" name="group" value={group}/>
    <input type="hidden" name="round" value={round?.id}/>
  </>;
  return <>
    {data && round ? <>
      <h2>{t("eta", { period: label, number: round.number })}</h2>
      <p>{t("etaDate", { date: format.dateTime(round.dueDate, { dateStyle: "medium" }), time: data.drawTime })}</p>
      {round.drawnAt && round.winnerName && round.winnerShareId &&
        <WinnerReveal key={round.id} name={round.winnerName} share={round.winnerShareId.slice(-8)}/>}
      <Presence key={round.id + round.winnerShareId} group={group} admin={admin} initial={snapshot(data, new Date())}/>
      {plan && <article>
        {round.fallbackReason && <p>{t("absent", { reason: round.fallbackReason })}</p>}
        <p>{t("collected", { amount: etb(plan.collected) })}</p>
        {plan.deductions.map(d => <p key={d.debtId}>{t("deduct", { amount: etb(d.amountSantim), name: d.name!, period: label, number: d.number })}</p>)}
        <h2>{t("net", { amount: etb(plan.net) })}</h2>
        {plan.short.map(s => <p key={s.shareId}>{t("owes", { debtor: s.name, amount: etb(s.amountSantim), winner: round.winnerName! })}</p>)}
        {admin && (round.contributions.some(c => c.status === "PENDING") ?
          <p>{t("review")}</p> :
          <Submit action={manage} label={t("record")}>
            {common}
            <input type="hidden" name="kind" value="payout"/>
            <input type="hidden" name="expected" value={plan.collected}/>
            <label>{t("guarantor")}<input required maxLength={120} name="guarantor"/></label>
            <small>{t("recordHint")}</small>
          </Submit>)}
      </article>}
      {admin && !round.drawnAt && <details>
        <summary>{t("transferTitle")}</summary>
        <p>{t("transferHint")}</p>
        {data.memberships.map(m => m.shares.map(s =>
          <Submit key={s.id} action={manage} label={t("transfer")}>
            {common}
            <input type="hidden" name="kind" value="transfer"/>
            <input type="hidden" name="from" value={m.id}/>
            <input type="hidden" name="share" value={s.id}/>
            <label>{m.user.name} · {s.id.slice(-8)} {s.wonRound && t("won")}
              <select name="to" required defaultValue="">
                <option value="">{t("replacement")}</option>
                {data.memberships.filter(r => r.id !== m.id).map(r =>
                  <option key={r.id} value={r.id}>{r.user.name}</option>)}
              </select>
            </label>
          </Submit>))}
      </details>}
    </> : <h2>{t("complete")}</h2>}
    <h2>{t("history")}</h2>
    {!history.length && <p>{t("noPayouts")}</p>}
    {history.map(r => {
      const received = Number(r.payout!.amountSantim);
      const recovered = r.debts.reduce((sum,d) => sum + d.amountSantim - remaining(d), 0);
      const deductions = r.payout!.settlements;
      return <article key={r.number}>
        <b>{label} {r.number} · {r.winnerName}</b>
        <p>{t("drawn", { date: format.dateTime(r.drawnAt!, { dateStyle: "medium", timeStyle: "short" }) })}</p>
        {r.winnerName && r.winnerShareId &&
          <WinnerReveal name={r.winnerName} share={r.winnerShareId.slice(-8)} historical/>}
        {r.fallbackReason && <p>{t("absent", { reason: r.fallbackReason })}</p>}
        <p>{t("received", { amount: etb(received + recovered) })}</p>
        {recovered > 0 && <p>{t("recovery", { amount: etb(received), extra: etb(recovered) })}</p>}
        <p>{t("deductions", { amount: etb(deductions.reduce((sum,d) => sum + d.amountSantim, 0)) })}</p>
        {deductions.map(d => <p key={d.debt.round.number + "-" + deductions.indexOf(d)}>
          {t("recipient", { amount: etb(d.amountSantim), name: d.debt.round.winnerName!, period: label, number: d.debt.round.number })}
        </p>)}
        {r.debts.map(d => <p key={d.id}>{d.share.membership.user.name} · {remaining(d) ? t("outstanding", { amount: etb(remaining(d)) }) : t("settled")}</p>)}
      </article>;
    })}
  </>;
}
