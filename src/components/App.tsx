"use client";

import type React from "react";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { CARDS, cardById } from "@/lib/cards";
import { DEFAULT_MODEL, MODELS, modelById, modelByKey, type ModelKey } from "@/lib/models";
import { addLine, getStats, hunt, listPage, markFresh, publish } from "@/lib/client";
import { dict } from "@/lib/i18n";
import type { Condition, Lang } from "@/lib/types";
import { missCount } from "@/lib/types";
import Guide from "./Guide";
import { Checks, Desk, Pick, Plate, Stamp } from "./parts";

type Phase = "intro" | "deck" | "order" | "work" | "verdict" | "guide";
type Run = {
  titleEn?: string;
  titleJa?: string;
  conditions?: Condition[];
  src?: string;
  model?: string;
  judged?: boolean;
  id?: string;
  claim?: string;
  storable?: boolean;
  error?: string;
};

const LANG_KEY = "ood.lang";

export default function App() {
  const [lang, setLang] = useState<Lang>("en");
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => {
    // shown inside an <iframe> (e.g. the artist's portfolio): offer the full-size page in its own tab
    try {
      setEmbedded(window.self !== window.top);
    } catch {
      setEmbedded(true);
    }
  }, []);
  // a small embed (a portfolio thumbnail such as 280×360) shows a poster with a link to the full work instead
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!embedded) return;
    const fit = () => setCompact(window.innerWidth < 480 || window.innerHeight < 560);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [embedded]);
  const t = dict[lang];
  const [phase, setPhase] = useState<Phase>("intro");
  const [about, setAbout] = useState(false);
  const [count, setCount] = useState<number | null>(null); // the newest number
  const [shown, setShown] = useState<number | null>(null); // how many are on show

  const [cardIdx, setCardIdx] = useState(0);
  const [card, setCard] = useState<string | undefined>();
  const [order, setOrder] = useState("");
  const [modelKey, setModelKey] = useState<ModelKey>(DEFAULT_MODEL);
  const [left, setLeft] = useState<Record<string, number>>({});
  useEffect(() => {
    try {
      const v = localStorage.getItem("ood.model");
      if (modelByKey(v)) setModelKey(v as ModelKey);
    } catch {}
  }, []);
  useEffect(() => {
    if (phase !== "order") return;
    getStats().then((st) => {
      const l = Object.fromEntries(st.map((x) => [x.key, x.left]));
      setLeft(l);
      // if the chosen model has run out for today, move to one that has not
      if (l[modelKey] === 0) {
        const other = MODELS.find((m) => l[m.key] !== 0);
        if (other) setModelKey(other.key);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  const pickModel = (k: ModelKey) => {
    setModelKey(k);
    try {
      localStorage.setItem("ood.model", k);
    } catch {}
  };
  const [remixOf, setRemixOf] = useState<{ id: string; number: number } | undefined>();

  const [run, setRun] = useState<Run>({});
  const [human, setHuman] = useState<(boolean | null)[]>([]);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState<number | null>(null);
  const [extra, setExtra] = useState<{ i: number; en: string; ja: string }[]>([]);
  const [lineBusy, setLineBusy] = useState(false);
  const [lineErr, setLineErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draftLine, setDraftLine] = useState("");
  const [pubError, setPubError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const [openId, setOpenId] = useState<string | undefined>();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === "en" || saved === "ja") setLang(saved);
      else if (navigator.language.startsWith("ja")) setLang("ja");
    } catch {}
    setCardIdx(Math.floor(Math.random() * CARDS.length));
    const s = new URLSearchParams(location.search).get("s");
    if (s && /^[\w-]{6,20}$/.test(s)) {
      setOpenId(s);
      setPhase("guide");
    }
    listPage()
      .then((p) => {
        setCount(p.offline ? null : (p.items[0]?.number ?? 0));
        setShown(p.offline ? null : (p.total ?? p.items[0]?.number ?? 0));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {}
  }, [lang]);

  const startOrder = (id?: string) => {
    setCard(id);
    setRemixOf(undefined);
    setOrder(""); // the example is only a placeholder: the visitor writes the order themselves
    setPhase("order");
  };

  const remix = useCallback((s: { id: string; number: number; order: string; card?: string }) => {
    setCard(s.card);
    setOrder(s.order);
    setRemixOf({ id: s.id, number: s.number });
    setOpenId(undefined);
    setPhase("order");
  }, []);

  const submit = async () => {
    const text = order.replace(/\s+/g, " ").trim();
    if (text.length < 4 || text.length > 200) return;
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setRun({});
    setHuman([]);
    setExtra([]);
    setAdding(false);
    setLineErr(null);
    setAdded(null);
    setPubError(null);
    setPhase("work");
    try {
      await hunt(
        { order: text, card, remixOf: remixOf?.id, model: modelKey },
        (e) => {
          if (e.type === "plan") setRun((r) => ({ ...r, titleEn: e.titleEn, titleJa: e.titleJa, conditions: e.conditions }));
          else if (e.type === "image") setRun((r) => ({ ...r, src: e.src, model: e.model }));
          else if (e.type === "judge") {
            setRun((r) => ({ ...r, conditions: e.conditions, judged: true }));
            setHuman(e.conditions.map(() => null));
            setPhase("verdict");
          } else if (e.type === "done") setRun((r) => ({ ...r, id: e.id, claim: e.claim, storable: e.storable }));
          else if (e.type === "error") setRun((r) => ({ ...r, error: e.code }));
        },
        ac.signal,
      );
    } catch {
      if (!ac.signal.aborted) setRun((r) => ({ ...r, error: "default" }));
    }
  };

  const base = run.conditions ?? [];
  const conditions: Condition[] = [
    ...base.map((c, i) => (human[i] === null || human[i] === undefined ? c : { ...c, human: human[i] as boolean })),
    ...extra.map((x) => ({ en: x.en, ja: x.ja, judge: true, human: false, added: true })),
  ];
  const miss = run.judged ? missCount(conditions) : 0;

  const flip = (i: number) => {
    if (added !== null) return;
    if (i >= base.length) return setExtra((xs) => xs.filter((_, j) => j !== i - base.length));
    setHuman((h) => {
      const next = [...h];
      const c = run.conditions?.[i];
      if (!c) return h;
      const current = next[i] ?? c.judge === true;
      const flipped = !current;
      next[i] = flipped === (c.judge === true) ? null : flipped;
      return next;
    });
  };

  const doPublish = async () => {
    if (!run.id || !run.claim || busy) return;
    setBusy(true);
    setPubError(null);
    try {
      const n = await publish(run.id, run.claim, human, extra.map((x) => x.i));
      markFresh();
      setAdded(n);
      setCount((c) => Math.max(c ?? 0, n));
      setShown((c) => (c === null ? c : c + 1));
    } catch (e) {
      setPubError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const err = (code?: string) => (code ? (t.errors[code] ?? t.errors.default) : "");
  const title = lang === "ja" ? run.titleJa : run.titleEn;
  const c = CARDS[cardIdx];

  if (compact)
    return (
      <div className="embedPoster">
        <div className="win">
          <header className="titlebar">
            <span>Shell Tool 1.1</span>
          </header>
          <div className="embedBody">
            <p className="embedCmd">$ cat README</p>
            <p className="embedSub">{t.subtitle}</p>
            <h1>Out of Distribution</h1>
            <a className="primary" href="/" target="_blank" rel="noopener">
              {t.openTab} ↗
            </a>
          </div>
        </div>
      </div>
    );

  const tool =
    phase === "intro" ? "Shell Tool" : phase === "deck" ? "Card Tool" : phase === "order" ? "Order Tool" : phase === "guide" ? "Field Guide" : "Graphics Tool";

  return (
    <div className="app">
      <Desk count={count} shown={shown} phase={phase} />

      <div className="win main">
        <header className="titlebar">
          <button className="brand" onClick={() => setPhase("intro")}>
            {tool} 1.1
          </button>
          <nav>
            <button onClick={() => setLang(lang === "en" ? "ja" : "en")} lang={lang === "en" ? "ja" : "en"}>
              {t.lang}
            </button>
            <button onClick={() => setAbout(true)}>{t.about}</button>
            {embedded && (
              <a className="openTab" href="/" target="_blank" rel="noopener" aria-label={t.openTab} title={t.openTab}>
                ↗
              </a>
            )}
          </nav>
        </header>
      <main className={`stage ${phase}`}>
        {phase === "intro" && (
          <section className="intro">
            <div className="introMain">
              <p className="prompt">$ cat README</p>
              <p className="kicker">{t.subtitle}</p>
              <h1>
                Out of{" "}
                <br />
                Distribution
              </h1>
              <p className="lead">{t.lead}</p>
              {shown !== null && <p className="count">{t.collected(shown)}</p>}
              <p className="prompt">
                $ <i className="cursor" aria-hidden />
              </p>
            </div>
            <div className="actions two">
              <button className="ghost" onClick={() => setPhase("guide")}>
                {t.guide}
              </button>
              <button className="primary" onClick={() => setPhase("deck")}>
                {t.hunt}
              </button>
            </div>
          </section>
        )}

        {phase === "deck" && (
          <section className="deck">
            <div className="secHead">
              <h2>{t.deckTitle}</h2>
              <p>{t.deckNote}</p>
            </div>
            {/* wide screens: every card at once */}
            <div className="cardGrid">
              {CARDS.map((x, i) => (
                <button
                  key={x.id}
                  className={`gcard${i === cardIdx ? " on" : ""}`}
                  aria-pressed={i === cardIdx}
                  onClick={() => setCardIdx(i)}
                  onDoubleClick={() => startOrder(x.id)}
                >
                  <b>{x[lang].name}</b>
                  <span>{x[lang].hint}</span>
                  <i>“{x[lang].example}”</i>
                </button>
              ))}
            </div>
            <div className="cardWrap">
              <button className="arrow" aria-label={t.prev} onClick={() => setCardIdx((i) => (i + CARDS.length - 1) % CARDS.length)}>
                ‹
              </button>
              <article className="wcard" key={c.id}>
                <h3>{c[lang].name}</h3>
                <p className="hint">{c[lang].hint}</p>
                <p className="example">“{c[lang].example}”</p>
              </article>
              <button className="arrow" aria-label={t.next} onClick={() => setCardIdx((i) => (i + 1) % CARDS.length)}>
                ›
              </button>
            </div>
            <div className="dots" aria-hidden>
              {CARDS.map((x, i) => (
                <i key={x.id} className={i === cardIdx ? "on" : ""} />
              ))}
            </div>
            <div className="actions two">
              <button className="ghost" onClick={() => startOrder(undefined)}>
                {t.free}
              </button>
              <button className="primary" onClick={() => startOrder(c.id)}>
                {t.useCard}
              </button>
            </div>
          </section>
        )}

        {phase === "order" && (
          <section className="orderSec">
            <div className="secHead">
              <h2>{t.orderTitle}</h2>
              <p>{remixOf ? t.remixing(remixOf.number) : card ? cardById(card)?.[lang].name : ""}</p>
            </div>
            <div className="modelPick">
              <span className="modelLabel">{t.orderTo}</span>
              <Pick
                label={t.orderTo}
                value={modelKey}
                onChange={pickModel}
                options={MODELS.filter((m) => left[m.key] !== 0).map((m) => ({ value: m.key, label: m.name, note: m.maker }))}
              />
              {MODELS.every((m) => left[m.key] === 0) && <p className="note">{t.errors.closed_today}</p>}
            </div>
            <label className="orderBox">
              <textarea
                value={order}
                maxLength={200}
                rows={4}
                placeholder={!remixOf && card ? cardById(card)?.[lang].example : t.orderPlaceholder}
                onChange={(e) => setOrder(e.target.value)}
                autoFocus
              />
              <span className="len">{order.length} / 200</span>
            </label>
            <p className="note">{t.orderNote}</p>
            {card && !remixOf && <p className="note hintLine">{cardById(card)?.[lang].hint}</p>}
            <div className="foot">
            <div className="actions two">
              <button className="ghost" onClick={() => setPhase(remixOf ? "guide" : "deck")}>
                {t.back}
              </button>
              <button className="primary" disabled={order.trim().length < 4} onClick={submit}>
                {t.submit}
              </button>
            </div>
            </div>
          </section>
        )}

        {(phase === "work" || phase === "verdict") && (
          <section className="verdict" style={{ "--less": `${Math.max(0, Math.min(3, conditions.length) - 2) * 56}px` } as React.CSSProperties}>
            <Plate src={run.src} alt={title ?? ""} pending={!run.src && !run.error}>
              {run.judged && <Stamp miss={miss} t={t} />}
            </Plate>

            <div className="label">
              <h2>{title ?? (run.error ? "" : "…")}</h2>
              <p className="ordered">“{order.replace(/\s+/g, " ").trim()}”</p>
              <p className="drawnBy">{t.drawnByModel(modelById(run.model)?.name ?? modelByKey(modelKey)?.name ?? "")}</p>
            </div>

            {run.error ? (
              <p className="error">{err(run.error)}</p>
            ) : !run.judged ? (
              <div className="steps">
                <Step on={!!run.conditions} active label={t.stepRead} />
                <Step on={!!run.src} active={!!run.conditions} label={t.stepDraw} />
                <Step on={false} active={!!run.src} label={t.stepInspect} />
                {run.conditions && (
                  <div className="willCheck">
                    <span>{t.willCheck}</span>
                    <ol>
                      {run.conditions.map((x, i) => (
                        <li key={i}>{lang === "ja" ? x.ja : x.en}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            ) : (
              <>
                <p className="missLine">
                  <b>{t.missOf(miss, conditions.length)}</b>
                  {added === null && <span>{t.disagree}</span>}
                </p>
                <div className="checkScroll">
                  <Checks conditions={conditions} lang={lang} t={t} onFlip={added === null ? flip : undefined} />
                </div>
                {added === null && run.storable !== false && extra.length < 3 &&
                  (adding ? (
                    <form
                      className="addForm"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const v = draftLine.replace(/\s+/g, " ").trim().slice(0, 80);
                        if (!v || lineBusy || !run.id || !run.claim) return;
                        setLineBusy(true);
                        setLineErr(null);
                        try {
                          const l = await addLine(run.id, run.claim, v);
                          setExtra((xs) => [...xs, l]);
                          setDraftLine("");
                          setAdding(false);
                        } catch (err) {
                          setLineErr((err as Error).message === "rejected" ? t.lineRejected : t.lineFailed);
                        } finally {
                          setLineBusy(false);
                        }
                      }}
                    >
                      <input value={draftLine} maxLength={80} placeholder={t.addPlaceholder} disabled={lineBusy} onChange={(e) => setDraftLine(e.target.value)} autoFocus />
                      <button type="submit" className="primary" disabled={lineBusy}>{lineBusy ? t.addBusy : t.addOk}</button>
                      {lineErr && <p className="lineErr">{lineErr}</p>}
                    </form>
                  ) : (
                    <button type="button" className="addLine" onClick={() => setAdding(true)}>
                      {t.addLine}
                    </button>
                  ))}
              </>
            )}

            <div className="foot">
              {added !== null ? (
                <>
                  <p className="added">{t.added(added)}</p>
                  <div className="actions two">
                    <button className="ghost" onClick={() => setPhase("deck")}>
                      {t.again}
                    </button>
                    <button className="primary" onClick={() => { setOpenId(run.id); setPhase("guide"); }}>
                      {t.seeGuide}
                    </button>
                  </div>
                </>
              ) : run.judged ? (
                <>
                  {pubError && <p className="error small">{err(pubError)}</p>}
                  {miss > 0 && run.storable === false && <p className="note small">{t.offlineNote}</p>}
                  <div className="actions two">
                    <button className="ghost" onClick={() => setPhase("order")}>
                      {miss > 0 ? t.edit : t.back}
                    </button>
                    {miss > 0 ? (
                      <button className="primary" disabled={!run.storable || busy} onClick={doPublish}>
                        {busy ? t.publishing : t.publish}
                      </button>
                    ) : (
                      <button className="primary" onClick={() => setPhase("order")}>
                        {t.stranger}
                      </button>
                    )}
                  </div>
                </>
              ) : run.error ? (
                <div className="actions two">
                  <button className="ghost" onClick={() => setPhase("deck")}>
                    {t.back}
                  </button>
                  <button className="primary" onClick={() => setPhase("order")}>
                    {t.edit}
                  </button>
                </div>
              ) : null}
            </div>
          </section>
        )}

        {phase === "guide" && (
          <Guide lang={lang} t={t} openId={openId} onOpen={setOpenId} onRemix={remix} onHunt={() => setPhase("deck")} />
        )}
      </main>
      </div>

      {about && (
        <div className="win about" role="dialog" aria-modal="true">
          <header className="titlebar">
            <span>Shell Tool 1.1</span>
            <nav>
              <button onClick={() => setAbout(false)}>{t.close}</button>
            </nav>
          </header>
          <div className="man">
            <p className="prompt">$ man ood</p>
            <p className="manHead">
              <span>OOD(1)</span>
              <span>{t.aboutTitle}</span>
            </p>
            <h3>NAME</h3>
            <p className="ind">
              <mark>Out of Distribution</mark> — {t.subtitle}
            </p>
            <h3>DESCRIPTION</h3>
            {t.aboutBody.map((p, i) => (
              <p key={i} className="ind">
                {p}
              </p>
            ))}
            <h3>CREDITS</h3>
            <dl className="ind creditList">
              <dt>Concept &amp; Development</dt>
              <dd>
                <a href="https://www.mako-bouzu.com" target="_blank" rel="noopener noreferrer">
                  makobouzu
                </a>{" "}
                <span className="nowrap">(Makoto Amano)</span>
              </dd>
              {t.toolCredits.map(([k, v]) => {
                // a line break before the bracket, so names never wrap in odd places
                return (
                  <Fragment key={k}>
                    <dt>{k}</dt>
                    <dd>
                      {v.split("\n").map((line, j) => {
                        const i = line.indexOf(" (");
                        return (
                          <span key={j} className="creditLine">
                            {/* one line when it fits; otherwise the bracket moves to the next line whole */}
                            {i < 0 ? line : <>{line.slice(0, i)} <span className="nowrap">{line.slice(i + 1)}</span></>}
                          </span>
                        );
                      })}
                    </dd>
                  </Fragment>
                );
              })}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}

function Step({ on, active, label }: { on: boolean; active?: boolean; label: string }) {
  if (!on && !active) return null;
  return (
    <p className={`step ${on ? "on" : "active"}`}>
      <span>&gt; {label} ...</span>
      {on ? <b> done</b> : <i className="cursor" aria-hidden />}
    </p>
  );
}
