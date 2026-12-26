"use client";

import type React from "react";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getOne, getStats, imgSrc, listPage, type ModelStat, type Page } from "@/lib/client";
import { MODELS, modelById, type ModelKey } from "@/lib/models";
import { cardById } from "@/lib/cards";
import { type Dict, pad } from "@/lib/i18n";
import type { Lang, Specimen } from "@/lib/types";
import Dither from "./Dither";
import { Checks, Pick, Plate } from "./parts";

type Props = {
  lang: Lang;
  t: Dict;
  openId?: string;
  onOpen: (id?: string) => void;
  onRemix: (s: Specimen) => void;
  onHunt: () => void;
};

export default function Guide({ lang, t, openId, onOpen, onRemix, onHunt }: Props) {
  // the guide is one long list, newest first; more is fetched as the visitor scrolls towards the end
  const [page, setPage] = useState<Page | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const savedScroll = useRef(0);
  const [failed, setFailed] = useState(false);
  const [detail, setDetail] = useState<Specimen | null>(null);
  const [filter, setFilter] = useState<ModelKey | "">("");
  const [stats, setStats] = useState<ModelStat[]>([]);

  useEffect(() => {
    getStats().then(setStats);
  }, []);

  useEffect(() => {
    let live = true;
    setFailed(false);
    savedScroll.current = 0;
    listPage(undefined, filter || undefined)
      .then((p) => live && setPage(p))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [filter]);

  const loadMore = useCallback(() => {
    if (!page?.more || loadingMore || !page.items.length) return;
    setLoadingMore(true);
    listPage(page.items[page.items.length - 1].number, filter || undefined)
      .then((p) => setPage((cur) => (cur ? { ...p, total: cur.total, items: [...cur.items, ...p.items.filter((x) => !cur.items.some((y) => y.id === x.id))] } : p)))
      .catch(() => {})
      .finally(() => setLoadingMore(false));
  }, [page, loadingMore, filter]);

  // fetch the next page when the end of the list comes into view
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !scroller.current || detail) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && loadMore(), { root: scroller.current, rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, detail, page]);

  // back from a specimen: return to the same place in the list
  useLayoutEffect(() => {
    if (!detail && scroller.current) scroller.current.scrollTop = savedScroll.current;
  }, [detail]);

  useEffect(() => {
    if (!openId) return setDetail(null);
    const hit = page?.items.find((s) => s.id === openId);
    if (hit) return setDetail(hit);
    let live = true;
    getOne(openId).then((s) => {
      if (!live) return;
      if (s) setDetail(s);
      else onOpen(undefined);
    });
    return () => {
      live = false;
    };
  }, [openId, page, onOpen]);

  const items = page?.items ?? [];
  const total = page?.total ?? items[0]?.number;

  if (detail) {
    const title = lang === "ja" ? detail.titleJa : detail.titleEn;
    const date = detail.createdAt.slice(0, 10);
    const card = cardById(detail.card);
    return (
      <section className="detail" style={{ "--less": `${Math.max(0, Math.min(3, detail.conditions.length) - 2) * 56}px` } as React.CSSProperties}>
        <Plate src={imgSrc(detail.id)} alt={title} />
        <div className="label">
          <p className="no">
            No. {pad(detail.number)}
            {card ? ` · ${card[lang].name}` : ""}
          </p>
          <h2>{title}</h2>
          <p className="ordered">“{detail.order}”</p>
        </div>
        <div className="checkScroll">
          <Checks conditions={detail.conditions} lang={lang} t={t} />
        </div>
        <dl className="meta">
          <div>
            <dt>{t.drawnBy}</dt>
            <dd>{modelById(detail.model)?.name ?? detail.model}</dd>
          </div>
          <div>
            <dt>{t.inspectedBy}</dt>
            <dd>{detail.judgeModel}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{date}</dd>
          </div>
        </dl>
        <div className="foot">
          <div className="actions two">
            <button className="ghost" onClick={() => onOpen(undefined)}>
              {t.back}
            </button>
            <button className="primary" onClick={() => onRemix(detail)}>
              {t.remix}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="guide">
      <div className="secHead row">
        <h2>{t.guideTitle}</h2>
        {total !== undefined && !filter && <p>{t.collected(total)}</p>}
      </div>
      <div className="modelFilter">
        <Pick
          label={t.allModels}
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setPage(null);
          }}
          options={[{ value: "" as ModelKey | "", label: t.allModels }, ...MODELS.map((m) => ({ value: m.key as ModelKey | "", label: m.name, note: m.maker }))]}
        />
        {filter && <small>{(() => { const st = stats.find((x) => x.key === filter); return st ? t.missRate(st.miss, st.n) : ""; })()}</small>}
      </div>

      {failed ? (
        <p className="empty">{t.errors.default}</p>
      ) : !page ? (
        <div className="grid">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="tile ghostTile" />
          ))}
        </div>
      ) : page.offline ? (
        <p className="empty">{t.offline}</p>
      ) : items.length === 0 ? (
        <p className="empty">{t.empty}</p>
      ) : (
        <div className="gridScroll" ref={scroller} onScroll={(e) => (savedScroll.current = e.currentTarget.scrollTop)}>
        <div className="grid">
          {items.map((s) => (
            <button key={s.id} className="tile" onClick={() => onOpen(s.id)}>
              <span className="tileImg">
                <Dither src={imgSrc(s.id, 384)} alt={lang === "ja" ? s.titleJa : s.titleEn} toggle={false} />
              </span>
              <span className="tileLabel">
                <b>No. {pad(s.number)}</b>
                <span>{lang === "ja" ? s.titleJa : s.titleEn}</span>
              </span>
            </button>
          ))}
          {Array.from({ length: Math.max(0, 6 - items.length) }, (_, i) => (
            <span key={`e${i}`} className="tile emptyTile" />
          ))}
        </div>
        <div ref={sentinel} className="gridEnd" aria-hidden>
          {page.more ? (loadingMore ? "…" : "") : items.length > 6 ? "— end —" : ""}
        </div>
        </div>
      )}

      <div className="foot">
        <div className="actions">
          <button className="primary" onClick={onHunt}>
            {t.huntShort}
          </button>
        </div>
      </div>
    </section>
  );
}
