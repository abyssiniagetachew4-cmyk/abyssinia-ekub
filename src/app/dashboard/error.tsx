"use client";

import { useTranslations } from "next-intl";

export default function DashboardError() {
  const t = useTranslations();
  return <div className="overview">
    <h1>{t("dashboard")}</h1>
    <p role="alert">{t("dashboardFailed")}</p>
    <button onClick={() => location.reload()}>{t("retry")}</button>
  </div>;
}
