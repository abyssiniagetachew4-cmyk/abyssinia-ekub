import { dashboardPath } from "@/lib/admin";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import AuthForm from "../auth-form";

export async function generateMetadata() {
  const t = await getTranslations();
  return { title: t("register") };
}

export default async function Page() {
  const user = await currentUser();
  if (user) redirect(dashboardPath(user.id));
  return <AuthForm signup={true} />;
}
