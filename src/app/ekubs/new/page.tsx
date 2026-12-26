import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import Submit from "@/app/submit";
import { createEkub } from "@/app/ekub-actions";

export async function generateMetadata() {
  const t = await getTranslations();
  return { title: t("createTitle") };
}

export default async function NewEkub() {
  const t = await getTranslations();
  await requireUser();
  return <div className="creation">
    <Link href="/dashboard">{t("back")}</Link>
    <h1>{t("createTitle")}</h1>
    <Submit action={createEkub} label={t("create")}>
      <label>{t("groupName")}<input name="name" required maxLength={100}/></label>
      <label>{t("visibility")}<select name="isPublic" defaultValue="private">
        <option value="private">{t("privateGroup")}</option>
        <option value="public">{t("publicGroup")}</option>
      </select></label>
      <label>{t("groupDescription")}<textarea name="description" maxLength={500} rows={3}/></label>
      <small>{t("publicHint")}</small>
      <label>{t("shareLimit")}<input type="number" name="maxShares" min="2" max="9999" required defaultValue="100"/></label>
      <label>{t("amount")}<input name="amountSantim" type="number" min="0.01" step="0.01" required/></label>
      <label>{t("fee")}<input name="lateFeeSantim" type="number" min="0" step="0.01" required defaultValue="0"/></label>
      <label>{t("frequency")}<select name="frequency"><option value="WEEKLY">{t("weekly")}</option><option value="MONTHLY">{t("monthly")}</option></select></label>
      <label>{t("startDate")} ({t("gregorian")})<input type="date" name="startDate" required/></label>
      <label>{t("drawTime")}<input type="time" name="drawTime" required defaultValue="18:00"/></label>
      <label>{t("mine")}<input type="number" name="ownShares" min="0" max="999" defaultValue="0" required/></label>
      <p>{t("creationHint")}</p>
    </Submit>
  </div>;
}
