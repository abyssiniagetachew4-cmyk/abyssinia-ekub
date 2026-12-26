import Install from "./install";

import { dashboardPath } from "@/lib/admin";
import { connectionFailed } from "@/lib/database-read";
import DatabaseUnavailable from "./database-unavailable";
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
    manifest: "/manifest.webmanifest",
    icons: { icon: "/mark.svg", apple: "/ekub-180.png" },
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
  const user = await currentUser().catch(error => {
    if (!connectionFailed(error)) throw error;
    return undefined;
  });
  const dark = (await cookies()).get("night")?.value === "1";
  return <html lang={locale} data-night={dark}><body>
    <NextIntlClientProvider>
      {user !== undefined && <Navigation home={user ? dashboardPath(user.id) : "/"} avatarKey={user?.avatarKey} name={user?.name} dark={dark}/>}
      <Install/>
      <main>
        <Suspense fallback={<p role="status">{t("loading")}</p>}>
          {user === undefined ? <DatabaseUnavailable/> : children}
        </Suspense>
      </main>
    </NextIntlClientProvider>
  </body></html>;
}
