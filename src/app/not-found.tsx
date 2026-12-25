import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  return { title: (await getTranslations())("notFound") };
}

export default async function NotFound() {
  const t = await getTranslations();
  return <div><h1>{t("notFound")}</h1><Link href="/dashboard">{t("back")}</Link></div>;
}
