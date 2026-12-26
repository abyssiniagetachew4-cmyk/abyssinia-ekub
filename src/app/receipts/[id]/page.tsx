import { notFound } from "next/navigation";
import { getUi } from "@/i18n/ui";
import { requireUser } from "@/lib/session";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { personalReceipts, receiptFields } from "@/lib/receipts";
import Print from "./print";

export default async function Receipt({ params }: PageProps<"/receipts/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const { t, format, etb } = await getUi();
  const row = await readWithRetry(() => prisma.contribution.findFirst({
    where: { id, status: "CONFIRMED", corrections: { none: {} },
      OR: [personalReceipts(user.id), { round: { equb: { organizerId: user.id } } }] },
    select: { ...receiptFields, reference: true, shareId: true, corrects: { select: { actorId: true } } },
  }));
  if (!row) notFound();
  const payerId = row.corrects?.actorId;
  const payer = payerId && await readWithRetry(() => prisma.user.findUnique({
    where: { id: payerId }, select: { name: true },
  }));
  return <div className="receipt">
    <small>{t("brand")} · {t("CONFIRMED")}</small>
    <h1>{t("receipt")}</h1>
    <code>{row.id}</code>
    <h2>{row.round.equb.name}</h2>
    <p>{payer && payer.name} · {t("share", { id: row.shareId.slice(-8) })}</p>
    <p>{t("round")} {row.round.number} · {format.dateTime(row.createdAt, { dateStyle: "medium", timeStyle: "medium" })}</p>
    {row.reference && <p>{t("reference", { value: row.reference })}</p>}
    <h2>{etb(row.amountSantim + row.lateFeeSantim)}</h2>
    <p>{t("late", { amount: etb(row.lateFeeSantim) })}</p>
    <p>{t("receiptHint")}</p>
    <Print/>
  </div>;
}