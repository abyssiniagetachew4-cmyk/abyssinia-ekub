"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import LocalizedForm from "../localized-form";
import { requestCode, resetPassword } from "./actions";

export default function RecoveryForm({ delivery }: { delivery: boolean }) {
  const t = useTranslations();
  const [email, setEmail] = useState("");
  const [notice, send, sending] = useActionState(requestCode, "");
  const [result, reset, saving] = useActionState(resetPassword, "");
  return <div className="auth" data-standalone-auth>
    <div className="credentials">
    <h1>{t("resetPass")}</h1>
    {result === "resetDone" ? <p role="status">{t("resetDone")}</p> : <>
      <LocalizedForm action={send}>
        <label>{t("email")}<input name="email" type="email" required autoComplete="email"
          maxLength={254} value={email} onChange={e => setEmail(e.target.value)}/></label>
        {delivery ? <button disabled={sending || saving}>{t("sendCode")}</button> : <p>{t("noDelivery")}</p>}
        {notice && <p role="status">{t(notice)}</p>}
      </LocalizedForm>
      <LocalizedForm action={reset}>
        <input type="hidden" name="email" value={email}/>
        <label>{t("resetCode")}<input name="code" autoComplete="one-time-code" required spellCheck={false}/></label>
        <label>{t("newPass")}<input name="password" type="password" autoComplete="new-password" required minLength={12}/></label>
        <small>{t("passwordHint")}</small>
        <label>{t("repeatPass")}<input name="confirm" type="password" autoComplete="new-password" required minLength={12}/></label>
        {result && <p role="alert">{t(t.has(result) ? result : "errors.fields")}</p>}
        <button disabled={!email || saving || sending}>{saving ? t("saving") : t("resetPass")}</button>
      </LocalizedForm>
    </>}
    <footer><Link href="/login">{t("login")}</Link></footer>
    </div>
  </div>;
}
