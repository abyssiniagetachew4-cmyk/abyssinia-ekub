"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import LocalizedForm from "../localized-form";
import { saveProfile } from "./actions";

export default function Editor({ name, phone, photo }: { name: string; phone: string; photo: boolean }) {
  const t = useTranslations();
  const [status, submit, pending] = useActionState(saveProfile, "");
  const [remove, setRemove] = useState(false);
  return <LocalizedForm className="profileEditor" action={submit}>
    <h2>{t("editAccount")}</h2>
    <label>{t("name")}<input name="name" defaultValue={name} autoComplete="name" maxLength={100} required/></label>
    <label>{t("phoneLabel")}<input name="phone" type="tel" autoComplete="tel" maxLength={32} defaultValue={phone}/></label>
    <label>{t("avatarLabel")}<input type="file" name="photo" accept="image/jpeg,image/png" disabled={photo && remove}/></label>
    {photo && <label><input type="checkbox" name="remove" checked={remove} onChange={e => setRemove(e.target.checked)}/> {t("removeAvatar")}</label>}
    <button disabled={pending}>{pending ? t("saving") : t("saveAccount")}</button>
    {status && <p role="status">{t(status)}</p>}
  </LocalizedForm>;
}