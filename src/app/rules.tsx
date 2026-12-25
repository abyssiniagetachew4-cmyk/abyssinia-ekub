import { getUi } from "@/i18n/ui";
import type { Equb } from "@prisma/client";

export const ruleFields = {
  name: true, frequency: true, startDate: true, amountSantim: true, lateFeeSantim: true, drawTime: true,
} as const;

export default async function Rules({ group }: { group: Pick<Equb, keyof typeof ruleFields> }) {
  const { t, format, etb } = await getUi();
  return <>
    <h1>{group.name}</h1>
    <p>{t("starts", { frequency: group.frequency === "WEEKLY" ? t("weekly") : t("monthly"), date: format.dateTime(group.startDate, { dateStyle: "medium" }) })}</p>
    <p>{t("atTime", { time: group.drawTime })}</p>
    <p>{t("perShare", { amount: etb(group.amountSantim), fee: etb(group.lateFeeSantim) })}</p>
    <details><summary>{t("rules")}</summary>
      <p>{t("rulesText")}</p>
    </details>
  </>;
}
