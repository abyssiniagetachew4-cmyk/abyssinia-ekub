"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void> };

export default function Install() {
  const t = useTranslations();
  const [prompt, setPrompt] = useState<InstallEvent>();
  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.register("/sw.js").catch(() => console.warn("service-worker"));
    }
    function available(event: Event) {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    }
    function installed() { setPrompt(undefined); }
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  if (!prompt) return null;
  return <button className="installApp" type="button" onClick={async () => {
    setPrompt(undefined);
    await prompt.prompt();
  }}><Download/>{t("installApp")}</button>;
}