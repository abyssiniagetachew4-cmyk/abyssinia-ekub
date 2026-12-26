import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { logout } from "../actions";
import { Users, Flag, Layers3, Activity } from "lucide-react";
import { getUi } from "@/i18n/ui";
import { requireUser } from "@/lib/session";
import { isAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { readWithRetry } from "@/lib/database-read";
import Control from "./control";

export default async function Admin({ searchParams }: PageProps<"/admin">) {
  const user = await requireUser();
  const { t, format } = await getUi();
  if (!isAdmin(user.id)) return <div>
    <h1>{t("adminRequired")}</h1>
    <p role="alert">{t("adminDenied", { email: user.email })}</p>
    <form action={logout}><button>{t("logout")}</button></form>
    <footer><Link href="/dashboard">{t("dashboard")}</Link></footer>
  </div>;
  const params = await searchParams;
  const tab = params.tab === "allEkubs" || params.tab === "flagged" ? params.tab : "accounts";
  const q = typeof params.q === "string" ? params.q.trim().slice(0,100) : "";
  const match = { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
  const page = Math.min(100000, Math.max(1, Math.floor(Number(params.page)) || 1));
  const limit = 15;
  const paging = { skip: (page - 1) * limit, take: limit + 1, orderBy: [{ createdAt: "desc" }, { id: "desc" }] } satisfies Pick<Prisma.UserFindManyArgs, "skip" | "take" | "orderBy">;
  const flagged = { reports: { some: {} } };
  const [accounts, groups, active, reported, users, ekubs] = await Promise.all([
    readWithRetry(() => prisma.user.count()),
    readWithRetry(() => prisma.equb.count()),
    readWithRetry(() => prisma.equb.count({ where: { status: "ACTIVE" } })),
    readWithRetry(() => prisma.equb.count({ where: flagged })),
    tab !== "accounts" ? [] : readWithRetry(() => prisma.user.findMany({
      ...paging, where: { OR: [{ name: match }, { email: match }] },
      select: { id: true, name: true, email: true, createdAt: true },
    })),
    tab === "accounts" ? [] : readWithRetry(() => prisma.equb.findMany({
      ...paging, where: { ...(tab === "flagged" && flagged), OR: [{ name: match }, { organizer: { name: match } }] },
      select: { id: true, name: true, status: true, isPublic: true, description: true,
        organizer: { select: { name: true } }, _count: { select: { reports: true } },
        auditLogs: { where: { action: "ADMIN_HIDE" }, take: 1, select: { id: true } } },
    })),
  ]);
  const href = (page: number) => ({ pathname: "/admin", query: { tab, q, page } });
  return <div className="overview">
    <header><h1>{t("platformAdmin")}</h1><Link href="/dashboard">{t("dashboard")}</Link></header>
    <section className="metrics">
      <div><Users/>{t("accounts")}<strong>{accounts}</strong></div>
      <div><Layers3/>{t("allEkubs")}<strong>{groups}</strong></div>
      <div><Activity/>{t("activeGroups")}<strong>{active}</strong></div>
      <div><Flag/>{t("flagged")}<strong>{reported}</strong></div>
    </section>
    <nav className="scopes" aria-label={t("platformAdmin")}>
      {["accounts","allEkubs","flagged"].map(key =>
        <Link key={key} href={{ pathname: "/admin", query: { tab: key } }} aria-current={tab === key}>{t(key)}</Link>)}
    </nav>
    <form action="/admin" method="get" className="adminSearch">
      <input type="hidden" name="tab" value={tab}/>
      <label>{t(tab === "accounts" ? "adminSearch" : "adminGroups")}
        <input key={tab+q} type="search" name="q" maxLength={100} defaultValue={q}/>
      </label>
      <button>{t("search")}</button>
    </form>
    {users.slice(0,limit).map(u => <article key={u.id}>
      <header><b>{u.name}</b><small>{format.dateTime(u.createdAt, { dateStyle: "medium" })}</small></header>
      <p>{u.email}</p>
      {isAdmin(u.id) ? <small>{t("platformAdmin")}</small> : <Control target={u.id} operation="endSessions"/>}
    </article>)}
    {ekubs.slice(0,limit).map(g => <article key={g.id}>
      <header><b>{g.name}</b><span>{t(g.status === "ACTIVE" ? "liveGroup" : g.status === "DRAFT" ? "draft" : "complete")}</span></header>
      <p>{t("organizer")} · {g.organizer.name} · {t("flags", { count: g._count.reports })}</p>
      {g.description && <p>{g.description}</p>}
      {g.status === "DRAFT" && g._count.reports > 0 && (g.isPublic || g.auditLogs.length > 0) &&
        <Control key={String(g.isPublic)} target={g.id} operation={g.isPublic ? "hideListing" : "restoreListing"}/>}
    </article>)}
    {!users.length && !ekubs.length && <p>{t("adminEmpty")}</p>}
    <nav className="scopes">
      {page > 1 && <Link href={href(page-1)}>{t("adminPrev")}</Link>}
      {users.length + ekubs.length > limit && <Link href={href(page+1)}>{t("adminNext")}</Link>}
    </nav>
  </div>;
}
