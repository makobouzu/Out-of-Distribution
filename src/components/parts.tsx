"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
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
      <DeskWin cls="console" title="Shell Tool 1.1">
        <pre>{consoleText(phase, count, clock)}</pre>
      </DeskWin>
      <DeskWin cls="clock" title="Clock Tool 1.1">
        <pre>{clock}</pre>
      </DeskWin>
      {/* more windows, only on wide screens */}
      <DeskWin cls="wide perf" title="Perf Meter 1.1">
        <Perf />
      </DeskWin>
      <DeskWin cls="wide cardsWin" title="Text Tool 1.1 - ~/cards">
        <pre>{CARDS.map((c) => `-rw-r--r--  1 ood  ${String(c.en.hint.length * 37).padStart(5)}  ${c.id}.txt`).join("\n")}</pre>
      </DeskWin>
      <DeskWin cls="wide spheres" title="Graphics Tool 1.1">
        <pre>$ spheresdemo</pre>
        <Spheres />
      </DeskWin>
      <DeskWin cls="wide topWin" title="Shell Tool 1.1 - top">
        <pre>{`$ top -b -n 1 | head
  PID USER  %CPU %MEM COMMAND
 4127 ood   97.3 31.2 draw
 4128 ood    2.1  8.4 inspect
  812 ood    0.4  1.1 clocktool
  640 root   0.1  0.6 sunview
    1 root   0.0  0.1 init`}</pre>
      </DeskWin>
    </div>
  );
}

// Background windows can be dragged by their title bar, but do nothing else. The main window stays in front.
let topZ = 1;
function DeskWin({ cls, title, children }: { cls: string; title: string; children: ReactNode }) {
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [z, setZ] = useState(0);
  const drag = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number } | null>(null);
  return (
    <div className={`win ${cls}`} style={{ translate: `${off.x}px ${off.y}px`, zIndex: z || undefined }}>
      <div
        className="titlebar grab"
        onPointerDown={(e) => {
          drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: off.x, oy: off.y };
          e.currentTarget.setPointerCapture(e.pointerId);
          setZ(++topZ);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          // move in whole pixels steps of 2, like an old window manager's outline drag
          setOff({ x: d.ox + Math.round((e.clientX - d.sx) / 2) * 2, y: d.oy + Math.round((e.clientY - d.sy) / 2) * 2 });
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <span>{title}</span>
      </div>
      {children}
    </div>
  );
}

/** A small load graph, like the old performance meter. One step per second. */
function Perf() {
  const [pts, setPts] = useState<number[]>(() => Array.from({ length: 40 }, (_, i) => 0.3 + 0.2 * Math.sin(i / 3)));
  useEffect(() => {
    const id = setInterval(() => setPts((p) => [...p.slice(1), Math.min(1, Math.max(0.05, p[p.length - 1] + (Math.random() - 0.5) * 0.3))]), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <svg className="perfGraph" viewBox="0 0 160 48" preserveAspectRatio="none">
      <text x="4" y="10">cpu</text>
      <polyline fill="none" stroke="#000" strokeWidth="1.5" points={pts.map((v, i) => `${i * 4},${46 - v * 34}`).join(" ")} />
    </svg>
  );
}

/** Three dithered spheres drawn once on a small canvas. */
function Spheres() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = 192, h = 128;
    c.width = w;
    c.height = h;
    const g = new Float32Array(w * h).fill(0.88);
    const balls = [
      [60, 64, 44],
      [128, 56, 36],
      [150, 100, 22],
    ];
    for (const [cx, cy, r] of balls)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const dx = (x - cx) / r, dy = (y - cy) / r, d = dx * dx + dy * dy;
          if (d > 1) continue;
          const z = Math.sqrt(1 - d);
          const l = Math.max(0, -0.5 * dx - 0.6 * dy + 0.62 * z);
          g[y * w + x] = Math.min(1, 0.05 + l * 1.05);
        }
    const img = c.getContext("2d")!.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x, old = g[i], v = old < 0.5 ? 0 : 1, e = (old - v) / 8;
        g[i] = v;
        for (const [ox, oy] of [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]) {
          const X = x + ox, Y = y + oy;
          if (X >= 0 && X < w && Y < h) g[Y * w + X] += e;
        }
        const k = v * 255;
        img.data.set([k, k, k, 255], i * 4);
      }
    c.getContext("2d")!.putImageData(img, 0, 0);
  }, []);
  return <canvas ref={ref} className="sphereCanvas" />;
}
