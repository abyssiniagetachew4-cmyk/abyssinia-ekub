import { getTranslations } from "next-intl/server";
export default async function Loading() {
  const t = await getTranslations();
  return <p role="status">{t("loadingGroup")}</p>;
}
