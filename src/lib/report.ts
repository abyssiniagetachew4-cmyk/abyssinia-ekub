import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { personalReceipts } from "@/lib/receipts";
import { monthlyTotals } from "@/lib/monthly";
import { getUi } from "@/i18n/ui";

export async function loadReport(group?: string | string[]) {
  const user = await requireUser();
  const { t, format } = await getUi();
  const groups = await readWithRetry(() => prisma.equb.findMany({
    where: { organizerId: user.id }, select: { id: true, name: true }, orderBy: { name: "asc" },
  }));
  const selected = groups.find(g => g.id === group);
  if (group && !selected) notFound();
  const entries = await readWithRetry(() => prisma.contribution.findMany({
    where: selected ? {
      status: "CONFIRMED", corrections: { none: {} },
      round: { equbId: selected.id, equb: { organizerId: user.id } },
    } : personalReceipts(user.id),
    select: { amountSantim: true, lateFeeSantim: true, createdAt: true },
  }));
  const { overall, months } = monthlyTotals(entries);
  const rows: [string, typeof overall][] = [...months, [t("allMonths"), overall]];
  const headers = [t("monthLabel"), t("paymentCount"), t("baseEtb"), t("feesEtb"), t("totalEtb")];
  const title = selected ? t("collections") + " · " + selected.name : t("personal");
  return { t, format, groups, selected, rows, headers, title, overall };
}