"use client";

import { useLocale, useTranslations } from "next-intl";

export default function Language() {
  const locale = useLocale();
  const t = useTranslations();
  return <nav className="locale" aria-label={t("language")}>
    {(["en","am"] as const).map(code =>
      <button type="button" key={code} lang={code} aria-pressed={locale === code}
        onClick={() => {
          if (code === locale) return;
          document.cookie = `NEXT_LOCALE=${code}; Path=/; Max-Age=31536000; SameSite=Lax`;
          location.reload();
        }}>{t(code === "am" ? "amharic" : "english")}</button>
    )}
  </nav>;
}
