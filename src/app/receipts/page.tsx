import Link from "next/link";
import { getUi } from "@/i18n/ui";
import { requireUser } from "@/lib/session";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { personalReceipts, receiptFields } from "@/lib/receipts";

export default async function Receipts() {
  const user = await requireUser();
  const { t, format, etb } = await getUi();
  const rows = await readWithRetry(() => prisma.contribution.findMany({
    where: personalReceipts(user.id), select: receiptFields, orderBy: { createdAt: "desc" },
  }));
  return <div>
    <h1>{t("receipts")}</h1>
    {!rows.length && <p>{t("noReceipts")}</p>}
    {rows.map(r => <Link className="receiptRow" href={"/receipts/" + r.id} key={r.id}>
      <span>{r.round.equb.name} · {t("round")} {r.round.number}
        <small>{format.dateTime(r.createdAt, { dateStyle: "medium" })}</small>
      </span>
      <b>{etb(r.amountSantim + r.lateFeeSantim)}</b>
    </Link>)}
  </div>;
}