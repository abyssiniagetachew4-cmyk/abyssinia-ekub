import { getTranslations } from "next-intl/server";
import WinnerReveal from "../ekubs/[id]/winner-reveal";

export default async function Preview() {
  const t = await getTranslations();
  return <div>
    <h1>{t("etaPreview")}</h1>
    <p>{t("etaSample")}</p>
    <WinnerReveal name={t("sampleWinner")} share="0001"/>
  </div>;
}