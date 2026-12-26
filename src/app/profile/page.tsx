import Editor from "./editor";
import { prisma } from "@/lib/prisma";
import { readWithRetry } from "@/lib/database-read";
import Link from "next/link";
import { isAdmin } from "@/lib/admin";
import { getTranslations } from "next-intl/server";
import { LogOut, Mail } from "lucide-react";
import { requireUser } from "@/lib/session";
import { logout } from "../actions";

export async function generateMetadata() {
  return { title: (await getTranslations())("profile") };
}

export default async function Profile() {
  const user = await requireUser();
  const t = await getTranslations();
  const details = await readWithRetry(() => prisma.user.findUniqueOrThrow({
    where: { id: user.id }, select: { phone: true },
  }));
  return <div className="profile">
    <span className="avatar" style={user.avatarKey ? { backgroundImage: `url(/profile/photo?v=${user.avatarKey})` } : undefined}>
      {!user.avatarKey && user.name.slice(0,1)}
    </span>
    <h1>{user.name}</h1>
    <p><Mail/> {user.email}</p>
    {isAdmin(user.id) && <p><Link href="/admin">{t("platformAdmin")}</Link></p>}
    <Editor name={user.name} phone={details.phone ?? ""} photo={!!user.avatarKey}/>
    <details className="installHelp"><summary>{t("installApp")}</summary><p>{t("installHelp")}</p></details>
    <form action={logout}><button><LogOut/>{t("logout")}</button></form>
  </div>;
}
