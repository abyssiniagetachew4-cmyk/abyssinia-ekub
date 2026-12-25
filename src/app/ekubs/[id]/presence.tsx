"use client";

import { useTranslations } from "next-intl";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { heartbeat, manage } from "@/app/eta-actions";
import Submit from "@/app/submit";

type State = NonNullable<Awaited<ReturnType<typeof heartbeat>>>;

export default function Presence({ group, initial, admin }: { group: string; initial: State; admin: boolean }) {
  const t = useTranslations();
  const [state, setState] = useState(initial);
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await heartbeat(group);
        if (!active) return;
        setFailed(false);
        if (!next || next.round !== initial.round || next.winner !== initial.winner ||
          next.revision !== initial.revision || next.members.length !== initial.members.length) {
          router.refresh();
        }
        if (next) setState(next);
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) timer = setTimeout(poll, 8000);
      }
    }
    void poll();
    return () => { active = false; clearTimeout(timer); };
  }, [group, initial, router]);
  return <article>
    {failed && <p role="alert">{t("connection")}</p>}
    {!state.winner && <>
      <b>{!state.due ? t("scheduled") : state.postponed ? t("postponed") : t("checking")}</b>
      <p>{t("keepOpen")}</p>
      <p aria-live="polite">{state.missing.length ? t("missing", { names: state.missing.join(", ") }) : t("everyone")}</p>
    </>}
    {state.members.map(m => <p key={m.id}>
      <b>{m.name}</b> · {t(m.status)} ({m.paid}/{m.total}) · {m.present ? t("online") : t("away")}
    </p>)}
    {admin && !state.winner && state.fallback && state.missing.length > 0 &&
      <Submit action={manage} label={t("fallback")}>
        <input type="hidden" name="kind" value="fallback"/>
        <input type="hidden" name="group" value={group}/>
        <input type="hidden" name="round" value={state.round}/>
        <label>{t("reason")}<input name="reason" required maxLength={300}/></label>
      </Submit>}
  </article>;
}
