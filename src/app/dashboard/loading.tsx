import { getTranslations } from "next-intl/server";
export default async function DashboardLoading() {
  const t = await getTranslations();
  return <div className="overview" role="status">{t("loadingGroups")}</div>;
}
