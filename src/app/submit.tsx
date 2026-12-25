"use client";

import { useTranslations } from "next-intl";
import LocalizedForm from "./localized-form";

import { useActionState, type ReactNode } from "react";

type Props = {
  action: (state: string, data: FormData) => Promise<string>;
  label: ReactNode;
  children?: ReactNode;
};

export default function Submit({ action, label, children }: Props) {
  const t = useTranslations();
  const [error, send, pending] = useActionState(action, "");
  return <LocalizedForm action={send}>
    {children}
    {error && <p role="alert">{t(t.has(error) ? error : "errors.fields")}</p>}
    <button disabled={pending}>{pending ? t("saving") : label}</button>
  </LocalizedForm>;
}
