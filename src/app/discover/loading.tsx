import { getTranslations } from "next-intl/server";

export default async function Loading() {
  return <div className="overview" role="status">{(await getTranslations())("loadingListings")}</div>;
}
