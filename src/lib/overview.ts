import type { Prisma } from "@prisma/client";
import { getUi } from "@/i18n/ui";
import { balances, dashboardQuery, paymentSummary, reminders } from "@/lib/dashboard";
import { drawAt, remaining, standing } from "@/lib/eta";
import { charge } from "@/lib/rounds";

type Group = Prisma.EqubGetPayload<ReturnType<typeof dashboardQuery>>;
type Ui = Awaited<ReturnType<typeof getUi>>;

export function summarize({ group, userId, ui, now }: { group: Group; userId: string; ui: Ui; now: Date }) {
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
