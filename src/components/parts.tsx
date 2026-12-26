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
  // added lines: tapping removes them while the verdict is still open
  return (
    <ol className="checks">
      {conditions.map((c, i) => {
        const ok = verdict(c);
        const overruled = !c.added && typeof c.human === "boolean" && c.human !== c.judge;
        const body = (
          <>
            <span className={`mark ${ok ? "ok" : "ng"}`} aria-label={ok ? "met" : "missed"}>
              {ok ? "○" : "×"}
            </span>
            <span className="what">
              <span className="cond">{lang === "ja" ? c.ja : c.en}</span>
              <span className="noteLine">
                {c.added
                  ? onFlip ? t.addedBy : t.addedByShown
                  : overruled
                  ? `${t.judge}: ${c.judge ? "○" : "×"} · ${t.disputed}`
                  : (lang === "ja" ? c.noteJa : c.noteEn) || ""}
              </span>
            </span>
          </>
        );
        return (
          <li key={i} className={overruled ? "overruled" : c.added ? "addedLine" : ""}>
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
function consoleText(phase: DeskPhase, count: number | null, shown: number | null, clock: string) {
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
${shown ?? n}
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
export function Desk({ count, shown, phase }: { count: number | null; shown: number | null; phase: DeskPhase }) {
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
        <Typed text={consoleText(phase, count, shown, clock)} restart={phase} />
      </DeskWin>
      <DeskWin cls="clock" title="Clock Tool 1.1">
        <pre>{clock}</pre>
      </DeskWin>
      <DeskWin cls="perf" title="Perf Meter 1.1">
        <Perf />
      </DeskWin>
      <DeskWin cls="cardsWin" title="Text Tool 1.1 - ~/cards">
        <Listing />
      </DeskWin>
      <DeskWin cls="spheres" title="Graphics Tool 1.1">
        <pre>$ spheresdemo</pre>
        <Spheres />
      </DeskWin>
      <DeskWin cls="topWin" title="Shell Tool 1.1 - top">
        <Top />
      </DeskWin>
    </div>
  );
}

// Background windows can be dragged by their title bar, but do nothing else. The main window stays in front.
let topZ = 1;
function DeskWin({ cls, title, children }: { cls: string; title: string; children: ReactNode }) {
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [z, setZ] = useState(0);
  // A new arrangement on every visit (not on every screen): each window is nudged by a random amount on the 8 px grid.
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vw = window.innerWidth;
    const step = (r: number) => Math.round((Math.random() * 2 - 1) * (r / 8)) * 8;
    if (vw >= 760 || /console|clock/.test(cls) || !el.current) return setOff({ x: step(vw >= 760 ? 96 : 48), y: step(vw >= 760 ? 72 : 56) });
    // On phones the lower windows peek out from behind the main window on either side, chosen at random:
    // the strip between the screen edge and the main window (32 px) shows a different part of it each time.
    const r = el.current.getBoundingClientRect();
    const k = Math.round((Math.random() * 64) / 8) * 8; // how far the window reaches in behind the main window
    const right = Math.random() < 0.5;
    const target = right ? vw - 32 - k : 32 + k - r.width;
    setOff({ x: Math.round((target - r.left) / 2) * 2, y: step(64) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const drag = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number } | null>(null);
  return (
    <div ref={el} className={`win ${cls}`} style={{ translate: `${off.x}px ${off.y}px`, zIndex: z || undefined }}>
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

/** Ticks every `ms` while the tab is visible; never ticks when the visitor prefers reduced motion. */
function useTick(ms: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => !document.hidden && setN((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return n;
}

/** Shell output typed out again on every screen, then a blinking cursor. */
function Typed({ text, restart }: { text: string; restart: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(1e4);
    setN(0);
    const id = setInterval(() => setN((x) => (x > 1e3 ? (clearInterval(id), x) : x + 3)), 24);
    return () => clearInterval(id);
  }, [restart]);
  return (
    <pre>
      {text.slice(0, n)}
      <i className="tcur" />
    </pre>
  );
}

/** The card files, with a selection bar walking down the list. */
function Listing() {
  const t = useTick(900);
  const sel = t % CARDS.length;
  return (
    <pre>
      {CARDS.map((c, i) => (
        <span key={c.id} className={i === sel ? "sel" : undefined}>
          {`-rw-r--r--  1 ood  ${String(c.en.hint.length * 37).padStart(5)}  ${c.id}.txt`}
          {"\n"}
        </span>
      ))}
    </pre>
  );
}

/** A process list that refreshes every two seconds. */
const PROCS: [number, string, number, number, string][] = [
  [4127, "ood ", 96, 31.2, "draw"],
  [4128, "ood ", 2.1, 8.4, "inspect"],
  [812, "ood ", 0.4, 1.1, "clocktool"],
  [640, "root", 0.2, 0.6, "sunview"],
  [903, "ood ", 0.1, 0.9, "perfmeter"],
  [1, "root", 0.0, 0.1, "init"],
];
function Top() {
  const t = useTick(2000);
  const rows = PROCS.map(([pid, u, cpu, mem, cmd], i) => {
    const j = t === 0 ? 0 : Math.sin(t * 1.7 + i * 2.3) * (cpu > 50 ? 6 : cpu * 0.8 + 0.3);
    return [pid, u, Math.min(99.9, Math.max(0, cpu + j)), mem, cmd] as const;
  }).sort((a, b) => b[2] - a[2]);
  return (
    <pre>
      {`$ top -b -n 1 | head
  PID USER  %CPU %MEM COMMAND
${rows.map(([pid, u, cpu, mem, cmd]) => `${String(pid).padStart(5)} ${u}  ${cpu.toFixed(1).padStart(4)} ${mem.toFixed(1).padStart(4)} ${cmd}`).join("\n")}`}
    </pre>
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

/** Three dithered spheres under a slowly circling light, redrawn a few times a second. */
function Spheres() {
  const ref = useRef<HTMLCanvasElement>(null);
  const t = useTick(150);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = 192, h = 128;
    c.width = w;
    c.height = h;
    const g = new Float32Array(w * h).fill(0.88);
    const a = -2.27 + 0.8 * Math.sin(t * 0.05), lx = 0.78 * Math.cos(a), ly = 0.78 * Math.sin(a);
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
          const l = Math.max(0, lx * dx + ly * dy + 0.62 * z);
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
  }, [t]);
  return <canvas ref={ref} className="sphereCanvas" />;
}

/** A single-choice menu in the workstation style (the browser's own select menu does not match the screen). */
export function Pick<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string; note?: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const cur = options.find((o) => o.value === value) ?? options[0];
  useEffect(() => {
    if (!open) return;
    setHi(Math.max(0, options.findIndex((o) => o.value === value)));
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const choose = (o: (typeof options)[number]) => {
    if (o.disabled) return;
    onChange(o.value);
    setOpen(false);
  };
  const step = (d: number) => {
    let i = hi;
    for (let k = 0; k < options.length; k++) {
      i = (i + d + options.length) % options.length;
      if (!options[i].disabled) break;
    }
    setHi(i);
  };
  return (
    <div
      className={`pick${open ? " open" : ""}`}
      ref={box}
      onKeyDown={(e) => {
        if (e.key === "Escape") return setOpen(false);
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          if (!open) return setOpen(true);
          return step(e.key === "ArrowDown" ? 1 : -1);
        }
        if ((e.key === "Enter" || e.key === " ") && open) {
          e.preventDefault();
          choose(options[hi]);
        }
      }}
    >
      <button type="button" className="pickBtn" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen((o) => !o)}>
        <span className="pickVal">
          <b>{cur?.label}</b>
          {cur?.note && <small>{cur.note}</small>}
        </span>
        <span className="pickArrow" aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <ul className="pickMenu" role="listbox" aria-label={label}>
          {options.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              aria-disabled={o.disabled || undefined}
              className={`${i === hi ? "hi" : ""}${o.disabled ? " off" : ""}`}
              onPointerEnter={() => !o.disabled && setHi(i)}
              onClick={() => choose(o)}
            >
              <span className="pickMark" aria-hidden>
                {o.value === value ? "●" : "○"}
              </span>
              <b>{o.label}</b>
              {o.note && <small>{o.note}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
