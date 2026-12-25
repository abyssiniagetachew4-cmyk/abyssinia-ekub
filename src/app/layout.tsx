import { Suspense } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import "@fontsource-variable/noto-sans-ethiopic";
import "./globals.css";
import "@fontsource-variable/manrope";
import Navigation from "./navigation";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/session";

export async function generateMetadata() {
  const t = await getTranslations();
  return {
    applicationName: t("brand"),
    icons: { icon: "/mark.svg" },
    title: { default: t("brand"), template: `%s | ${t("brand")}` },
    description: t("description"),
  };
}

type Props = { children: React.ReactNode };

export default function Layout({ children }: Props) {
  return <Suspense fallback={null}><Document>{children}</Document></Suspense>;
}

async function Document({ children }: Props) {
  const locale = await getLocale();
  const t = await getTranslations();
  const user = await currentUser();
  const dark = (await cookies()).get("night")?.value === "1";
  return <html lang={locale} data-night={dark}><body>
    <NextIntlClientProvider>
      <Navigation name={user?.name} dark={dark}/>
      <main>
        <Suspense fallback={<p role="status">{t("loading")}</p>}>{children}</Suspense>
      </main>
    </NextIntlClientProvider>
  </body></html>;
}
