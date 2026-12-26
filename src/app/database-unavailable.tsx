"use client";

import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import WinnerReveal from "./ekubs/[id]/winner-reveal";
import { logout } from "./actions";

export default function DatabaseUnavailable() {
  const t = useTranslations();
  return <div>
    <h1>{t("dbUnavailable")}</h1>
    <p role="alert">{t("dbRetry")}</p>
    <button type="button" onClick={() => location.reload()}><RefreshCw/>{t("retry")}</button>
    <form action={logout}><button type="submit">{t("logout")}</button></form>
    <details>
      <summary>{t("etaPreview")}</summary>
      <p>{t("etaSample")}</p>
      <WinnerReveal name={t("sampleWinner")} share="0001" historical/>
    </details>
  </div>;
}
