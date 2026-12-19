"use client";

import type { ReactNode } from "react";
import type { Dict } from "@/lib/i18n";
import type { Condition, Lang } from "@/lib/types";
import { verdict } from "@/lib/types";

/** A mounted specimen plate: square picture with a thin mount. */
export function Plate({ src, alt, pending, children }: { src?: string; alt: string; pending?: boolean; children?: ReactNode }) {
  return (
    <figure className={`plate ${pending ? "pending" : ""}`}>
      <div className="plateIn">
        {src ? <img src={src} alt={alt} decoding="async" /> : <span className="blank" aria-hidden />}
        {children}
      </div>
    </figure>
  );
}

export function Stamp({ miss, t }: { miss: number; t: Dict }) {
  return <span className={`stamp ${miss > 0 ? "miss" : "hit"}`}>{miss > 0 ? t.missed : t.drawn}</span>;
}

/** The inspection sheet: one line per condition with the inspector's mark and, if different, the visitor's. */
export function Checks({
  conditions,
  lang,
  t,
  onFlip,
}: {
  conditions: Condition[];
  lang: Lang;
  t: Dict;
  onFlip?: (i: number) => void;
}) {
  return (
    <ol className="checks">
      {conditions.map((c, i) => {
        const ok = verdict(c);
        const overruled = typeof c.human === "boolean" && c.human !== c.judge;
        const body = (
          <>
            <span className={`mark ${ok ? "ok" : "ng"}`} aria-label={ok ? "met" : "missed"}>
              {ok ? "○" : "×"}
            </span>
            <span className="what">
              <span className="cond">{lang === "ja" ? c.ja : c.en}</span>
              <span className="noteLine">
                {overruled
                  ? `${t.judge}: ${c.judge ? "○" : "×"} · ${t.disputed}`
                  : (lang === "ja" ? c.noteJa : c.noteEn) || ""}
              </span>
            </span>
          </>
        );
        return (
          <li key={i} className={overruled ? "overruled" : ""}>
            {onFlip ? (
              <button type="button" onClick={() => onFlip(i)}>
                {body}
              </button>
            ) : (
              <div>{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
