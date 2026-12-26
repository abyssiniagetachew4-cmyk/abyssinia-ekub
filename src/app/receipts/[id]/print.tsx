"use client";

import { useTranslations } from "next-intl";

export default function Print() {
  const t = useTranslations();
  return <button onClick={() => window.print()}>{t("printPdf")}</button>;
}