import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";
import { getFormatter, getTranslations } from "next-intl/server";

export async function getUi() {
  const [t, base, locale, jar] = await Promise.all([getTranslations(), getFormatter(), getLocale(), cookies()]);
  const ethiopian = jar.get("ethiopian")?.value === "1";
  const format = {
    ...base,
    dateTime(value: Date, options: Pick<Intl.DateTimeFormatOptions, "dateStyle" | "timeStyle">) {
      if (!ethiopian) return base.dateTime(value, options);
      return new Intl.DateTimeFormat(locale, {
        ...options, calendar: "ethiopic", timeZone: "Africa/Addis_Ababa",
      }).format(value);
    },
  };
  const etb = (santim: number) => t("money", {
    amount: format.number(santim / 100, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  });
  return { t, format, etb, ethiopian };
}
