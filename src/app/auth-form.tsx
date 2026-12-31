"use client";

import { useTranslations } from "next-intl";
import LocalizedForm from "./localized-form";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowRight, Compass, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { login, register } from "./actions";

export default function AuthForm({ signup, invite, listing }: { signup: boolean; invite?: string; listing?: string }) {
  const t = useTranslations();
  const returnTo = listing ? "/discover/" + listing : invite ? "/invite/" + invite : null;
  const alternate = returnTo ? returnTo + (signup ? "" : "?register=1") : signup ? "/login" : "/register";
  const [error, action, pending] = useActionState(signup ? register : login, "");
  const [visible, setVisible] = useState(false);
  const type = ["password", "text"][Number(visible)];
  const standalone = !returnTo;
  return <div className="auth" data-standalone-auth={standalone || undefined}>
    {!standalone && <aside>
      <h2>{t("together")}<br/><em>{t("sync")}</em></h2>
      <p>{t("intro")}</p>
    </aside>}
    <div className="credentials">
    <h1>{signup ? t("signup") : t("welcome")}</h1>
    <p>{signup ? t("begin") : t("signinHint")}</p>
    <LocalizedForm action={action}>
      {invite && <input type="hidden" name="invite" value={invite}/>}
      {listing && <input type="hidden" name="listing" value={listing}/>}
      {signup && <label>{t("name")}<span className="field"><UserRound/><input name="name" autoComplete="name" required maxLength={100}/></span></label>}
      <label>{t("email")}<span className="field"><Mail/><input name="email" type="email" placeholder={t("example")} autoComplete="email" required maxLength={254}/></span></label>
      {standalone && !signup ? <div className="passwordRow">
        <label htmlFor="password">{t("password")}</label>
        <Link href="/forgot-password">{t("forgot")}</Link>
      </div> : <label htmlFor="password">{t("password")}</label>}
      <span className="field"><LockKeyhole/><input id="password" name="password" type={type} autoComplete={signup ? "new-password" : "current-password"} required minLength={12}/>
        <button type="button" className="iconButton" aria-label={visible ? t("hidePassword") : t("showPassword")} onClick={() => setVisible(!visible)}>{visible ? <EyeOff/> : <Eye/>}</button>
      </span>
      {signup && <small>{t("passwordHint")}</small>}
      {error && <p role="alert">{t(t.has(error) ? error : "errors.fields")}</p>}
      <button disabled={pending}>{pending ? t("wait") : signup ? t("register") : t("login")} <ArrowRight/></button>
    </LocalizedForm>
    {!signup && !standalone && <footer><Link href="/forgot-password">{t("forgot")}</Link></footer>}
    <footer>{signup ? t("registered") : t("newHere")} <Link href={alternate}>{signup ? t("login") : t("register")}</Link></footer>
    <footer><Link href="/discover"><Compass/>{t("discover")}</Link></footer>
    </div>
  </div>;
}
