"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { administer } from "./actions";

export default function Control({ target, operation }: { target: string; operation: "hideListing" | "restoreListing" | "endSessions" }) {
  const t = useTranslations();
  const [status, submit, pending] = useActionState(administer, "");
  const label = t(operation);
  return <details>
    <summary>{label}</summary>
    <form action={submit}>
      <input type="hidden" name="target" value={target}/>
      <input type="hidden" name="operation" value={operation}/>
      <label><input type="checkbox" required name="confirm" value="yes"/> {t("adminConfirm")}</label>
      <button disabled={pending}>{pending ? t("saving") : label}</button>
      {status && <p role="status">{t(status)}</p>}
    </form>
  </details>;
}