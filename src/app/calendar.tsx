"use client";

import { useTranslations } from "next-intl";
import { CalendarDays } from "lucide-react";

export default function Calendar({ ethiopian }: { ethiopian: boolean }) {
  const t = useTranslations();
  return <button type="button" onClick={() => {
    document.cookie = `ethiopian=${Number(!ethiopian)};Path=/;Max-Age=31536000;SameSite=Lax`;
    location.reload();
  }}><CalendarDays/>{t(ethiopian ? "useGregorian" : "useEthiopian")}</button>;
}