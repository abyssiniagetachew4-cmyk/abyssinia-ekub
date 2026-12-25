"use client";

import { useTranslations } from "next-intl";

import { useState } from "react";

export default function InvitationLink({ code }: { code: string }) {
  const t = useTranslations();
  const [status, setStatus] = useState("");
  const path = "/invite/" + code;
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + path);
      setStatus(t("copied"));
    } catch {
      setStatus(t("copyFailed"));
    }
  }
  return <>
    <button onClick={copy}>{t("copy")}</button>
    <p role="status">{status}</p>
    <a href={path}>{t("openInvite")}</a>
  </>;
}
