"use client";

import { type ReactNode, useEffect, useState } from "react";
import { CARDS } from "@/lib/cards";
import Dither from "./Dither";
import type { Dict } from "@/lib/i18n";
import type { Condition, Lang } from "@/lib/types";
import { verdict } from "@/lib/types";

/** A mounted specimen plate: square picture with a thin mount. */
export function Plate({ src, alt, pending, children }: { src?: string; alt: string; pending?: boolean; children?: ReactNode }) {
  return (
    <figure className={`plate ${pending ? "pending" : ""}`}>
      <div className="plateIn">
        {src ? <Dither src={src} alt={alt} /> : <span className="blank" aria-hidden />}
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

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const p2 = (n: number) => String(n).padStart(2, "0");

type DeskPhase = "intro" | "deck" | "order" | "work" | "verdict" | "guide";

/** What the background terminal shows on each screen: a little Linux session that follows along. */
function consoleText(phase: DeskPhase, count: number | null, clock: string) {
  const n = count ?? 0;
  const last = Math.max(1, n);
  switch (phase) {
    case "deck":
      return `$ ls ~/cards
brim   clock  count     date   left
order  physics  scale   text   ...
$ wc -l ~/cards/* | tail -1
  ${CARDS.length} total
$ `;
    case "order":
      return `$ cat /etc/motd
Order something it has rarely seen.
$ vi ~/order.txt
"order.txt" [New]
$ `;
    case "work":
      return `$ ps aux | grep ood
ood  4127 97.3  draw    --size 768
ood  4128  2.1  inspect --strict
$ tail -f /var/log/ood/draw.log
$ `;
    case "verdict":
      return `$ tail -n 3 /var/log/ood/inspect.log
[ok] picture received
[..] checking conditions
[!!] mismatch found
$ `;
    case "guide":
      return `$ ls -lt /var/lib/ood/specimens | head -3
-rw-r--r-- 1 ood ood 181K ${String(last).padStart(4, "0")}.jpg
-rw-r--r-- 1 ood ood 176K ${String(Math.max(1, last - 1)).padStart(4, "0")}.jpg
$ ls /var/lib/ood/specimens | wc -l
${n}
$ `;
    default:
      return `$ uname -a
Linux ood 6.8.0-ood #1 SMP x86_64 GNU/Linux
$ uptime
 ${clock.slice(11, 19) || "00:00:00"} up 3 days,  load average: 0.08
$ `;
  }
}

/** The desktop behind the main window: a terminal and a clock, rearranged a little on every screen. */
export function Desk({ count, phase }: { count: number | null; phase: DeskPhase }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const clock = now
    ? `${DAYS[now.getDay()]} ${MONTHS[now.getMonth()]} ${p2(now.getDate())} ${p2(now.getHours())}:${p2(now.getMinutes())}:${p2(now.getSeconds())} ${now.getFullYear()}`
    : "";
  return (
    <div className={`desk at-${phase}`} aria-hidden>
      <div className="win console">
        <div className="titlebar">
          <span>Shell Tool 1.1</span>
        </div>
        <pre>{consoleText(phase, count, clock)}</pre>
      </div>
      <div className="win clock">
        <div className="titlebar">
          <span>Clock Tool 1.1</span>
        </div>
        <pre>{clock}</pre>
      </div>
    </div>
  );
}
