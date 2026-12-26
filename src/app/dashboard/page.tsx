import { connectionFailed, readWithRetry } from "@/lib/database-read";
import DatabaseUnavailable from "../database-unavailable";
import Calendar from "../calendar";
import { personalReceipts, receiptFields } from "@/lib/receipts";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { summarize } from "@/lib/overview";
import { getUi } from "@/i18n/ui";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { dashboardQuery, pendingQuery } from "@/lib/dashboard";
import { drawAt } from "@/lib/eta";
type Ui = Awaited<ReturnType<typeof getUi>>;
import { ArrowUpRight, Bell, CalendarDays, CircleCheck, Compass, Layers3, Plus, Users, Wallet } from "lucide-react";
import Submit from "../submit";
import { leave } from "../ekub-actions";
import RefreshDashboard from "./refresh";

export async function generateMetadata() {
  const t = await getTranslations();
  return { title: t("dashboard") };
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
  try {
    return await loadDashboard();
  } catch (error) {
    if (!connectionFailed(error)) throw error;
    return <DatabaseUnavailable/>;
  }
}

async function loadDashboard() {
  const user = await requireUser();
  const where = personalReceipts(user.id);
  const [ui, groups, pending, total, recent] = await Promise.all([
    getUi(), readWithRetry(() => prisma.equb.findMany(dashboardQuery(user.id))), readWithRetry(() => prisma.membership.findMany(pendingQuery(user.id))),
    readWithRetry(() => prisma.contribution.aggregate({ where, _sum: { amountSantim: true, lateFeeSantim: true } })),
    readWithRetry(() => prisma.contribution.findMany({ where, select: receiptFields, orderBy: { createdAt: "desc" }, take: 3 })),
  ]);
  const { t, etb, format } = ui;
  const now = new Date();
  const models = groups.map(group => summarize({ group, userId: user.id, ui, now }));
  const active = models.filter(m => m.current);
  const notices = active.flatMap(m => m.notices.map(note => ({ path:m.path, name:m.group.name, note })));
  const due = active.reduce((sum, m) => sum + (m.mine?.due ?? 0), 0);
  const shares = active.reduce((sum, m) => sum + (m.mine?.shares.length ?? 0), 0);
  const debt = models.reduce((sum, m) => sum + m.balance.owe, 0);
  const next = active.filter(m => !m.current.drawnAt)
    .sort((a,b) => drawAt(a.current.dueDate, a.group.drawTime).getTime() - drawAt(b.current.dueDate, b.group.drawTime).getTime())[0];
  return <div className="overview">
    {active.length > 0 && <RefreshDashboard/>}
    <header>
      <div>
        <small><CalendarDays/> {format.dateTime(now, { dateStyle: "full" })}</small>
        <h1>{t("greeting", { name: user.name.split(/\s+/)[0] })}</h1>
      </div>
      <Link href="/eta-preview">{t("etaPreview")} <ArrowUpRight/></Link>
      <Link href="/reports">{t("reports")} <ArrowUpRight/></Link>
      <Calendar ethiopian={ui.ethiopian}/>
      <Link className="primary" href="/ekubs/new"><Plus/>{t("create")}</Link>
    </header>
    <section className="metrics">
      <Link href="/receipts"><Wallet/>{t("paidTotal")}
        <strong>{etb((total._sum.amountSantim ?? 0) + (total._sum.lateFeeSantim ?? 0))}</strong>
        {t("receipts")} <ArrowUpRight/>
      </Link>
      <div><Layers3/>{t("pastDebt")}<strong>{etb(debt)}</strong></div>
      <div><CalendarDays/>{t("nextDraw")}
        {next ? <Link href={next.path}><strong>{next.group.name}</strong>
          {format.dateTime(next.current.dueDate, { dateStyle: "medium" })} · {next.group.drawTime}</Link> : <strong>—</strong>}
      </div>
    </section>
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
        <Link href="/notifications">{t("alerts")} <ArrowUpRight/></Link>
        {!notices.length && <p><CircleCheck/> {t("allClear")}</p>}
        {notices.map(({ path, name, note }) =>
          <Link key={path+note} href={path}><span><b>{name}</b>{note}</span><ArrowUpRight/></Link>)}
      </div>
    </div>
    {!!recent.length && <section className="recent">
      <header><h2>{t("recentPaid")}</h2><Link href="/receipts">{t("receipts")} <ArrowUpRight/></Link></header>
      {recent.map(r => <Link className="receiptRow" key={r.id} href={"/receipts/" + r.id}>
        <span><CircleCheck/> {r.round.equb.name} · {format.dateTime(r.createdAt, { dateStyle: "medium" })}</span>
        <b>{etb(r.amountSantim + r.lateFeeSantim)}</b>
      </Link>)}
    </section>}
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
