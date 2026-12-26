import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { currentUser } from "@/lib/session";
import { readWithRetry } from "@/lib/database-read";
import { prisma } from "@/lib/prisma";
import { id, capacityFields, freeShares, firstName, publicDraft } from "@/lib/ekub";
import Rules, { ruleFields } from "@/app/rules";
import AuthForm from "@/app/auth-form";
import Submit from "@/app/submit";
import { join, leave, report } from "@/app/ekub-actions";

export async function generateMetadata() {
  return { title: (await getTranslations())("discover") };
}

export default async function Listing({params, searchParams}: PageProps<"/discover/[id]">) {
  const t = await getTranslations();
  const back = <Link href="/discover">← {t("discover")}</Link>;
  const key = id.safeParse((await params).id);
  if (!key.success) return <div>{back}<p>{t("listingClosed")}</p></div>;
  const user = await currentUser();
  if (!user) {
    const signup = (await searchParams).register === "1";
    return <div>{back}<p>{t("safetyNotice")}</p>
      <AuthForm key={String(signup)} signup={signup} listing={key.data}/>
    </div>;
  }
  const g = await readWithRetry(() => prisma.equb.findFirst({
    where: {id:key.data, ...publicDraft},
    select: {
      ...ruleFields, ...capacityFields, description:true, organizerId:true,
      organizer:{select:{name:true}},
      reports:{where:{reporterId:user.id}, select:{id:true}},
    },
  }));
  if (!g) return <div>{back}<p>{t("listingClosed")}</p></div>;
  const member = await readWithRetry(() => prisma.membership.findUnique({
    where:{userId_equbId:{userId:user.id,equbId:key.data}},
    select:{id:true,approved:true,requestedShares:true},
  }));
  const free = freeShares(g);
  return <div>
    {back}
    <p className="notices">{t("safetyNotice")}</p>
    <Rules group={g}/>
    <p>{g.description}</p>
    <p>{t("host", {name:firstName(g.organizer.name)})}</p>
    <p>{t("freeShares", {count:free})}</p>
    {g.organizerId === user.id || member?.approved ?
      <Link href={"/ekubs/" + key.data}>{t("openGroup")}</Link> :
      member ? <>
        <p>{t("waiting", {count:member.requestedShares})}</p>
        <Submit action={leave} label={t("withdraw")}>
          <input type="hidden" name="withdraw" value="1"/>
          <input type="hidden" name="membership" value={member.id}/>
        </Submit>
      </> : !free ? <p>{t("listingClosed")}</p> :
      <Submit action={join} label={t("join")}>
        <input type="hidden" name="group" value={key.data}/>
        <label>{t("requested")}<input required type="number" name="requestedShares" min="1" max={Math.min(999,free)} defaultValue="1"/></label>
        <label><input required type="checkbox" name="accepted"/> {t("accept")}</label>
      </Submit>}
    {g.organizerId !== user.id && (g.reports.length ? <p role="status">{t("reportRecorded")}</p> :
      <Submit action={report} label={t("reportGroup")}>
        <input type="hidden" name="group" value={key.data}/>
      </Submit>)}
  </div>;
}
