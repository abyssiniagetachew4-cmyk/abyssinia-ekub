"use client";

import { useTranslations } from "next-intl";

export default function ErrorPage() {
  const t = useTranslations();
  return <div><h1>{t("unavailable")}</h1>
    <p role="alert">{t("loadFailed")}</p>
    <button onClick={() => location.reload()}>{t("retry")}</button>
  </div>;
}
