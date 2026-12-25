"use client";

import { useTranslations } from "next-intl";

export default function ErrorPage() {
  const t = useTranslations();
  return <div className="overview">
    <h1>{t("discover")}</h1>
    <p role="alert">{t("discoveryFailed")}</p>
    <button onClick={() => location.reload()}>{t("retry")}</button>
  </div>;
}
