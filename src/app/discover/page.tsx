import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getUi } from "@/i18n/ui";
import { browse, filters } from "@/lib/ekub";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { currentUser } from "@/lib/session";
import { report } from "../ekub-actions";
import Submit from "../submit";
import LocalizedForm from "../localized-form";
import { CalendarDays, Flag, Search, ShieldAlert, UserRound } from "lucide-react";

export async function generateMetadata() {
  return { title: (await getTranslations())("discover") };
}

export default async function Discover({ searchParams }: PageProps<"/discover">) {
  const { t, etb, format } = await getUi();
  const user = await currentUser();
  const raw = await searchParams;
  const parsed = filters.safeParse(raw);
  const groups = parsed.success ? await readWithRetry(() => browse(prisma, parsed.data)) : [];
  const reports = user ? await readWithRetry(() => prisma.report.findMany({
    where: { reporterId: user.id }, select: { equbId: true },
  })) : [];
  const reported = new Set(reports.map(r => r.equbId));
  return <div className="overview">
    <header className="discoverBanner">
      <h1>{t("discover")}</h1>
      <Link href={user ? "/dashboard" : "/login"}>{user ? t("dashboard") : t("login")}</Link>
    </header>
    <p className="notices"><ShieldAlert/>{t("safetyNotice")}</p>
    <LocalizedForm action="/discover" method="get" className="searchEkubs">
      <label>{t("findEkub")}<input name="q" type="search" maxLength={100} defaultValue={parsed.data?.q}/></label>
      <label>{t("minAmount")}<input name="min" type="number" min="0" step="0.01" defaultValue={typeof raw.min === "string" ? raw.min : ""}/></label>
      <label>{t("maxAmount")}<input name="max" type="number" min="0" step="0.01" defaultValue={typeof raw.max === "string" ? raw.max : ""}/></label>
      <label>{t("frequency")}<select name="frequency" defaultValue={parsed.data?.frequency}>
        <option value="">{t("allFrequencies")}</option>
        <option value="WEEKLY">{t("weekly")}</option>
        <option value="MONTHLY">{t("monthly")}</option>
      </select></label>
      <button><Search/>{t("search")}</button>
      <Link href="/discover" prefetch={false}>{t("clearFilters")}</Link>
    </LocalizedForm>
    {!parsed.success ? <p role="alert">{t("invalidFilters")}</p> :
      !groups.length && <p>{t("noListings")}</p>}
    <div className="listings">
      {groups.map(g => <article key={g.id} className="groupCard">
        <header><h3>{g.name}</h3><b>{t("freeShares", {count:g.free})}</b></header>
        <p>{g.description}</p>
        <strong>{etb(g.amountSantim)}</strong>
        <p><CalendarDays/> {t("starts", {
          frequency:g.frequency === "WEEKLY" ? t("weekly") : t("monthly"),
          date:format.dateTime(g.startDate, {dateStyle:"medium"}),
        })}</p>
        <p><UserRound/> {t("host", {name:g.organizer})}</p>
        <Link className="openGroup" href={"/discover/" + g.id}>{user ? t("viewRules") : t("loginToJoin")}</Link>
        {user && (reported.has(g.id) ? <p role="status">{t("reportRecorded")}</p> :
          <Submit action={report} label={<><Flag/>{t("reportGroup")}</>}>
            <input type="hidden" name="group" value={g.id}/>
          </Submit>)}
      </article>)}
    </div>
  </div>;
}
