"use client";

import { useTranslations } from "next-intl";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";

export default function InvitationLink({ code }: { code: string }) {
  const t = useTranslations();
  const [status, setStatus] = useState("");
  const [origin, setOrigin] = useState("");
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
    <details onToggle={event => setOrigin(event.currentTarget.open ? location.origin : "")}>
      <summary>{t("inviteQr")}</summary>
      {origin && <div className="inviteQr">
        <QRCodeSVG value={origin + path} level="M" marginSize={4} size={260} title={t("inviteQr")}/>
        <small>{t("qrHint")}</small>
        {["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(location.hostname) &&
          <p>{t("qrLocal")}</p>}
      </div>}
    </details>
  </>;
}
