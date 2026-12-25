import { getFormatter, getTranslations } from "next-intl/server";

export async function getUi() {
  const [t, format] = await Promise.all([getTranslations(), getFormatter()]);
  const etb = (santim: number) => t("money", {
    amount: format.number(santim / 100, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  });
  return { t, format, etb };
}
