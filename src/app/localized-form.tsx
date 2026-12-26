"use client";

import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";

export default function LocalizedForm(props: ComponentProps<"form">) {
  const t = useTranslations();
  function message(field: HTMLInputElement | HTMLSelectElement) {
    if (field instanceof HTMLSelectElement) return t("errors.selection");
    if (["evidence","photo"].includes(field.name)) return t("invalidImage");
    const validity = field.validity;
    if (field.type === "checkbox") return t("errors.accept");
    if (validity.badInput && field.type === "number") return t("errors.number");
    if (validity.valueMissing) return t("errors.required");
    if (validity.typeMismatch && field.type === "email") return t("errors.email");
    if (validity.tooShort && field.type === "password") return t("errors.short");
    if (validity.rangeUnderflow) return t("errors.min", { limit: field.min });
    if (validity.rangeOverflow) return t("errors.max", { limit: field.max });
    if (validity.stepMismatch && field.type === "number")
      return t(field.step === "0.01" ? "errors.precision" : "errors.integer");
    return t("errors.fields");
  }
  return <form {...props} onInvalidCapture={({ target }) => {
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
      target.setCustomValidity(message(target));
  }} onInputCapture={({ target }) => {
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
      target.setCustomValidity(target instanceof HTMLInputElement && ["evidence","photo"].includes(target.name) &&
        (target.files?.[0]?.size ?? 0) > 800 * 1024 ? t("invalidImage") : "");
  }}/>;
}
