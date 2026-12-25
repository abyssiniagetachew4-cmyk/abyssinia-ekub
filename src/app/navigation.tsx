"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Bell, CirclePlus, Compass, LayoutDashboard, LogOut, Moon, Sun, UserRound } from "lucide-react";
import Language from "./language";
import { logout } from "./actions";

export default function Navigation({ name, dark }: { name?: string; dark: boolean }) {
  const t = useTranslations();
  const path = usePathname();
  const [night, setNight] = useState(dark);
  const nextTheme = night ? t("lightMode") : t("darkMode");
  function toggle() {
    document.documentElement.dataset.night = String(!night);
    document.cookie = `night=${Number(!night)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    setNight(!night);
  }
  return <header className="mast">
    <div className="bar">
      <Link className="brand" href={name ? "/dashboard" : "/"}><i aria-hidden/>{t("brand")}</Link>
      {name && <nav className="destinations" aria-label={t("navigation")}>
        <Link href="/dashboard" aria-current={path === "/dashboard"}>
          <LayoutDashboard/>{t("dashboard")}
        </Link>
        <Link href="/discover" aria-current={path.startsWith("/discover")}>
          <Compass/>{t("explore")}
        </Link>
        <Link href="/ekubs/new" aria-current={path === "/ekubs/new"}>
          <CirclePlus/>{t("createShort")}
        </Link>
        <Link href="/dashboard#reminders"><Bell/>{t("reminders")}</Link>
        <Link href="/profile" aria-current={path === "/profile"}>
          <UserRound/>{t("profile")}
        </Link>
      </nav>}
      <div className="tools">
        <Language/>
        <button type="button" className="iconButton" title={nextTheme} aria-label={nextTheme} onClick={toggle}>
          {night ? <Sun/> : <Moon/>}
        </button>
        {name && <>
          <Link href="/profile" className="avatar" title={name} aria-label={t("profile")}>{name.slice(0,1)}</Link>
          <form action={logout}><button className="iconButton" title={t("logout")} aria-label={t("logout")}><LogOut/></button></form>
        </>}
      </div>
    </div>
  </header>;
}
