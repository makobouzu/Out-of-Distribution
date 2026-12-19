"use client";

import { useEffect, useState } from "react";
import { getOne, imgSrc, listPage, report, type Page } from "@/lib/client";
import { cardById } from "@/lib/cards";
import { type Dict, pad } from "@/lib/i18n";
import type { Lang, Specimen } from "@/lib/types";
import Dither from "./Dither";
import { Checks, Plate } from "./parts";

type Props = {
  lang: Lang;
  t: Dict;
  openId?: string;
  onOpen: (id?: string) => void;
  onRemix: (s: Specimen) => void;
  onHunt: () => void;
};

export default function Guide({ lang, t, openId, onOpen, onRemix, onHunt }: Props) {
  const [cursors, setCursors] = useState<(number | undefined)[]>([undefined]);
  const [page, setPage] = useState<Page | null>(null);
  const [failed, setFailed] = useState(false);
  const [detail, setDetail] = useState<Specimen | null>(null);
  const [reported, setReported] = useState<Set<string>>(new Set());
  const before = cursors[cursors.length - 1];

  useEffect(() => {
    let live = true;
    setFailed(false);
    listPage(before)
      .then((p) => live && setPage(p))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [before]);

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
  const latest = cursors.length === 1 ? items[0]?.number : undefined;

  if (detail) {
    const title = lang === "ja" ? detail.titleJa : detail.titleEn;
    const date = detail.createdAt.slice(0, 10);
    const card = cardById(detail.card);
    const isReported = reported.has(detail.id);
    return (
      <section className="detail">
        <Plate src={imgSrc(detail.id)} alt={title} />
        <div className="label">
          <p className="no">
            No. {pad(detail.number)}
            {card ? ` · ${card[lang].name}` : ""}
          </p>
          <h2>{title}</h2>
          <p className="ordered">“{detail.order}”</p>
        </div>
        <Checks conditions={detail.conditions} lang={lang} t={t} />
        <dl className="meta">
          <div>
            <dt>{t.drawnBy}</dt>
            <dd>{detail.model}</dd>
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
          <div className="actions three">
            <button className="ghost" onClick={() => onOpen(undefined)}>
              {t.back}
            </button>
            <button
              className="ghost"
              disabled={isReported}
              onClick={() => {
                if (!confirm(t.reportConfirm)) return;
                report(detail.id).finally(() => setReported((s) => new Set(s).add(detail.id)));
              }}
            >
              {isReported ? t.reported : t.report}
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
        {latest !== undefined && <p>{t.collected(latest)}</p>}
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
        <div className="grid">
          {items.map((s) => (
            <button key={s.id} className="tile" onClick={() => onOpen(s.id)}>
              <span className="tileImg">
                <Dither src={imgSrc(s.id)} alt={lang === "ja" ? s.titleJa : s.titleEn} toggle={false} />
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
      )}

      <div className="foot">
        <div className="actions three">
          <button className="ghost" disabled={cursors.length === 1} onClick={() => setCursors((c) => c.slice(0, -1))}>
            ‹ {t.newer}
          </button>
          <button
            className="ghost"
            disabled={!page?.more || !items.length}
            onClick={() => setCursors((c) => [...c, items[items.length - 1].number])}
          >
            {t.older} ›
          </button>
          <button className="primary" onClick={onHunt}>
            {t.huntShort}
          </button>
        </div>
      </div>
    </section>
  );
}
