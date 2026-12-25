import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { Prisma } from "@prisma/client";
import { getUi } from "@/i18n/ui";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { balances, dashboardQuery, paymentSummary, pendingQuery, reminders } from "@/lib/dashboard";
import { drawAt, remaining, standing } from "@/lib/eta";
import { charge } from "@/lib/rounds";
import { ArrowUpRight, Bell, CalendarDays, CircleCheck, Compass, Layers3, Plus, Users, Wallet } from "lucide-react";
import Submit from "../submit";
import { leave } from "../ekub-actions";
import RefreshDashboard from "./refresh";

export async function generateMetadata() {
  const t = await getTranslations();
  return { title: t("dashboard") };
}

type Group = Prisma.EqubGetPayload<ReturnType<typeof dashboardQuery>>;
type Ui = Awaited<ReturnType<typeof getUi>>;

function summarize({ group, userId, ui, now }: { group: Group; userId: string; ui: Ui; now: Date }) {
  const { t, format, etb } = ui;
  const owner = group.organizerId === userId;
  const path = "/ekubs/" + group.id;
  const period = group.frequency === "WEEKLY" ? t("week") : t("round");
  const date = (value: Date) => format.dateTime(value, { dateStyle: "medium" });
  const index = group.rounds.findIndex(r => !r.payout);
  const current = group.rounds[index];
  const history = group.rounds.filter(r => r.drawnAt).reverse();
  const entries = new Map(current?.contributions.map(c => [c.shareId, c]));
  const price = current ? charge(group, current.dueDate, now).total : 0;
  const roster = group.memberships.map(member => {
    const payments = member.shares.map(s => entries.get(s.id));
    return {
      ...member, status: standing(payments.map(p => p?.status)),
      ...paymentSummary(payments, price),
    };
  });
  const mine = roster.find(m => m.userId === userId);
  const totals = paymentSummary(Array.from(entries.values()), price);
  const debts = group.rounds.flatMap(r => r.debts.map(d => ({
    id: d.id, number: r.number, amount: remaining(d),
    debtor: d.share.membership.userId, name: d.share.membership.user.name,
    creditor: r.winnerUserId, winner: r.winnerName,
  }))).filter(d => d.amount > 0);
  const balance = balances(debts, userId);
  const next = mine?.unpaid ? current : group.rounds[index + 1];
  const won = history.filter(r => r.winnerUserId === userId).length;
  const notices: string[] = [];
  let drawStatus = "";
  if (current) {
    const draw = drawAt(current.dueDate, group.drawTime);
    const alerts = reminders(now, current.dueDate, draw, !!current.drawnAt, mine?.unpaid ?? 0, mine?.rejected ?? 0);
    if (alerts.rejected) notices.push(t("rejectionNotice", { count: mine!.rejected }));
    if (alerts.late) notices.push(t("lateNotice", { amount: etb(mine!.due), date: date(current.dueDate) }));
    if (alerts.soon) notices.push(t("soonNotice", { amount: etb(mine!.due), date: date(current.dueDate) }));
    if (alerts.draw) notices.push(t("etaNotice", { date: date(current.dueDate), time: group.drawTime }));
    if (!current.drawnAt && now >= draw) notices.push(t("joinDraw"));
    drawStatus = current.drawnAt ? t("winner", { name: current.winnerName! })
      : current.postponedAt ? t("postponed") : now >= draw ? t("checking") : t("scheduled");
  }
  if (owner && totals.pending) notices.push(t("confirmations", { count: totals.pending }));
  return { group, path, current, history, period, owner, roster, mine, totals, debts, balance, next, won, notices, drawStatus };
}

function Overview({ model, ui }: { model: ReturnType<typeof summarize>; ui: Ui }) {
  const { group, path, current, history, period, owner, roster, mine, totals, debts, balance, next, won, drawStatus } = model;
  const { t, format, etb } = ui;
  const date = (value: Date) => format.dateTime(value, { dateStyle: "medium" });
  return <article className="groupCard">
    <header>
      <div><small><Users/> {owner ? t("organizer") : t("member")}</small>
        <h3><Link href={path}>{group.name}</Link></h3>
      </div>
      <b>{current ? period + " " + current.number + " / " + group.rounds.length :
        group.status === "DRAFT" ? t("draft") : t("complete")}</b>
    </header>
    {group.status === "DRAFT" ? <p>{t("draftHint")}</p> : <>
      {current && <progress aria-label={t("progress")} value={current.number} max={group.rounds.length}/>}
      {current && <p><CalendarDays/> <b>{t("drawState")}</b> · {drawStatus}
        {!current.drawnAt && <> · {t("etaDate", { date: date(current.dueDate), time: group.drawTime })}</>}
      </p>}
      <div className="panels">
        {owner && <div>
          <h4><Users/> {t("group")}</h4>
          {current && <>
            <p>{t("collected", { amount: etb(totals.collected) })}</p>
            <p><Link href={path}>{t("confirmations", { count: totals.pending })}</Link></p>
            <ul>{roster.map(m => <li key={m.userId} className="standing">
              <span><i className="initial">{m.user.name.slice(0,1)}</i>{m.user.name}</span>
              <span data-status={m.status}>{t(m.status)} · {m.paid}/{m.shares.length}
                {m.pending > 0 && <> · {t("pendingCount", { count: m.pending })}</>}
              </span>
            </li>)}</ul>
          </>}
          <p>{t("totalDebt", { amount: etb(balance.outstanding) })}</p>
        </div>}
        {mine && <div>
          <h4><Layers3/> {t("mine")} · {mine.shares.length}</h4>
          {current && <>
            <p><b>{t(mine.status)}</b> · {t("confirmedCount", { paid: mine.paid, count: mine.shares.length })}</p>
            {mine.pending > 0 && <p>{t("pendingCount", { count: mine.pending })}</p>}
            <p>{next ? t("nextDue", { date: date(next.dueDate),
              amount: etb(mine.unpaid ? mine.due : group.amountSantim * mine.shares.length) }) : t("nothingDue")}</p>
          </>}
          <p>{won ? t("wins", { count: won }) : t("noWins")}</p>
          <p>{t("youOwe", { amount: etb(balance.owe) })}</p>
          <p>{t("owedToYou", { amount: etb(balance.owed) })}</p>
        </div>}
      </div>
      {!!debts.length && <details>
        <summary>{t("debtDetails")} · {debts.length}</summary>
        {debts.map(d => <p key={d.id}>{period} {d.number} · {t("owes", {
          debtor: d.name, amount: etb(d.amount), winner: d.winner!,
        })}</p>)}
      </details>}
      <details>
        <summary>{t("winners")} · {history.length}</summary>
        {!history.length && <p>{t("noWinners")}</p>}
        {history.map(r => <p key={r.id}>{period} {r.number} · {r.winnerName} · {r.payout ?
          t("initialPayout", { amount: etb(Number(r.payout.amountSantim)) }) : t("awaitingPayout")}</p>)}
      </details>
    </>}
    <Link className="openGroup" href={path}>{t("openGroup")} <ArrowUpRight/></Link>
  </article>;
}

export default async function Dashboard() {
  const user = await requireUser();
  const [ui, groups, pending] = await Promise.all([
    getUi(), prisma.equb.findMany(dashboardQuery(user.id)), prisma.membership.findMany(pendingQuery(user.id)),
  ]);
  const { t, etb, format } = ui;
  const now = new Date();
  const models = groups.map(group => summarize({ group, userId: user.id, ui, now }));
  const active = models.filter(m => m.current);
  const notices = active.flatMap(m => m.notices.map(note => ({ path:m.path, name:m.group.name, note })));
  const due = active.reduce((sum, m) => sum + (m.mine?.due ?? 0), 0);
  const shares = active.reduce((sum, m) => sum + (m.mine?.shares.length ?? 0), 0);
  return <div className="overview">
    {active.length > 0 && <RefreshDashboard/>}
    <header>
      <div>
        <small><CalendarDays/> {format.dateTime(now, { dateStyle: "full" })}</small>
        <h1>{t("greeting", { name: user.name.split(/\s+/)[0] })}</h1>
      </div>
      <Link className="primary" href="/ekubs/new"><Plus/>{t("create")}</Link>
    </header>
    <div className="summaryGrid">
      <div className="landscape">
        <span><Wallet/> {t("dueNow")}</span>
        <strong>{etb(due)}</strong>
        <div className="counts">
          <div>{t("activeGroups")}<b>{active.length}</b></div>
          <div>{t("mine")}<b>{shares}</b></div>
        </div>
      </div>
      <div id="reminders" tabIndex={-1}>
        <h2><Bell/> {t("reminders")} <b>{notices.length}</b></h2>
        {!notices.length && <p><CircleCheck/> {t("allClear")}</p>}
        {notices.map(({ path, name, note }) =>
          <Link key={path+note} href={path}><span><b>{name}</b>{note}</span><ArrowUpRight/></Link>)}
      </div>
    </div>
    <header><h2>{t("groups")}</h2><Link href="/discover"><Compass/>{t("discover")}</Link></header>
    {!groups.length && !pending.length && <article><p>{t("empty")}</p></article>}
    {models.map(model => <Overview key={model.path} model={model} ui={ui}/>)}
    {pending.map(m => <article key={m.id}>
      <b>{m.equb.name}</b>
      <p>{t("waiting", { count: m.requestedShares })}</p>
      <Submit action={leave} label={t("withdraw")}>
        <input type="hidden" name="withdraw" value="1"/>
        <input type="hidden" name="membership" value={m.id}/>
      </Submit>
    </article>)}
  </div>;
}
