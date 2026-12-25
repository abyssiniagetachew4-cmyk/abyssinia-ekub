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
  return <div className="profile">
    <span className="avatar">{user.name.slice(0,1)}</span>
    <h1>{user.name}</h1>
    <p><Mail/> {user.email}</p>
    <form action={logout}><button><LogOut/>{t("logout")}</button></form>
  </div>;
}
