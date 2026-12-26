"use client";

import { useState, type CSSProperties } from "react";
import { RotateCcw, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";

type Props = { name: string; share: string; historical?: boolean };

export default function WinnerReveal({ name, share, historical }: Props) {
  const t = useTranslations();
  const [play, setPlay] = useState(0);
  return <div className="etaReveal">
    <div role="status" aria-atomic="true">
      {(!historical || play > 0) && <div className="etaStage" key={play}>
        <div aria-hidden="true" className="etaBurst">
          {Array.from({ length: 28 }, (_, i) =>
            <i key={i} style={{
              "--angle": (360 * i / 28) + "deg",
              "--reach": (76 + i * 23 % 72) + "px",
              "--delay": (380 + i % 5 * 42) + "ms",
            } as CSSProperties}/>)}
        </div>
        <div className="etaMedal" aria-hidden="true"><Trophy/></div>
        <div className="etaResult">
          <strong>{t("winner", { name })}</strong>
          <span>{t("share", { id: share })}</span>
        </div>
      </div>}
    </div>
    <button type="button" onClick={() => setPlay(n => n + 1)}>
      <RotateCcw/>{t("replayEta")}
    </button>
  </div>;
}