import Link from "next/link";
import { Bell, ArrowUpRight, CircleCheck } from "lucide-react";
import { getUi } from "@/i18n/ui";
import { requireUser } from "@/lib/session";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { dashboardQuery } from "@/lib/dashboard";
import { summarize } from "@/lib/overview";
import { personalReceipts, receiptFields } from "@/lib/receipts";
import RefreshDashboard from "../dashboard/refresh";

export default async function Notifications() {
  const { id: userId } = await requireUser();
  const [ui, groups, requests, payments] = await Promise.all([
    getUi(), readWithRetry(() => prisma.equb.findMany(dashboardQuery(userId))),
    readWithRetry(() => prisma.equb.findMany({
      where: { organizerId: userId, status: "DRAFT", memberships: { some: { approved: false } } },
      select: { id: true, name: true, _count: { select: { memberships: { where: { approved: false } } } } },
    })),
    readWithRetry(() => prisma.contribution.findMany({ where: personalReceipts(userId), select: receiptFields,
      orderBy: { createdAt: "desc" }, take: 20 })),
  ]);
  const { t, format, etb } = ui;
  const now = new Date();
  const alerts = groups.flatMap(group => {
    const model = summarize({ group, userId, ui, now });
    return model.notices.map(note => ({ name: group.name, path: model.path, note }));
  });
  for (const group of requests) alerts.push({ name: group.name, path: "/ekubs/" + group.id,
    note: t("applications", { count: group._count.memberships }) });
  const events = [
    ...payments.map(p => ({ path: "/receipts/" + p.id, at: p.createdAt,
      name: p.round.equb.name, text: t("CONFIRMED") + " · " + etb(p.amountSantim + p.lateFeeSantim) })),
    ...groups.flatMap(g => g.rounds.filter(r => r.drawnAt).map(r => ({
      path: "/ekubs/" + g.id, at: r.drawnAt!, name: g.name,
      text: t("round") + " " + r.number + " · " + t("winner", { name: r.winnerName! }),
    }))),
  ].sort((a,b) => b.at.getTime() - a.at.getTime()).slice(0,20);
  return <div>
    <RefreshDashboard/>
    <h1>{t("alerts")}</h1>
    <h2><Bell/> {t("reminders")} · {alerts.length}</h2>
    {!alerts.length && <p><CircleCheck/> {t("allClear")}</p>}
    {alerts.map(a => <Link className="receiptRow" key={a.path+a.note} href={a.path}>
      <span>{a.name}<small>{a.note}</small></span><ArrowUpRight/>
    </Link>)}
    {!!events.length && <h2>{t("activity")}</h2>}
    {events.map(e => <Link className="receiptRow" key={e.path+e.at.getTime()} href={e.path}>
      <span>{e.name}<small>{e.text}</small></span>
      <small>{format.dateTime(e.at, { dateStyle: "medium", timeStyle: "short" })}</small>
    </Link>)}
  </div>;
}