"use client";

import { useCallback, useEffect, useState } from "react";

type Row = {
  id: string;
  number: number;
  seq: number;
  order: string;
  titleEn: string;
  titleJa: string;
  model: string;
  published: boolean;
  hidden: boolean;
  miss: number;
  createdAt: string;
};
type View = "guide" | "all";
/** time of drawing in Japan time, e.g. 2026-12-20 14:11 */
const jst = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t + 9 * 3600_000).toISOString().slice(0, 16).replace("T", " ") : "";
};
type ModelRow = { key: string; name: string; limit: number; used: number; total: number; usd: number; todayUsd: number; totalUsd: number };
type Lang = "en" | "ja";
type Msg = "" | "wrong" | "slow" | "off" | "storage" | "change";
type Count = { id: string; n: number } & Record<string, number | string>;
type Tab = "overview" | "history" | "specimens";

const T = {
  en: {
    lang: "日本語",
    password: "Password",
    open: "Open",
    reload: "Reload",
    lock: "Log out",
    title: (n: number) => `Admin · ${n} specimens`,
    msg: {
      wrong: "Wrong password.",
      slow: "Too many tries. Wait an hour.",
      off: "Admin is off (ADMIN_PASSWORD not set).",
      storage: "Storage error.",
      change: "Could not change it.",
    },
    credit: "AI Gateway credit",
    left: "left",
    usedTotal: "used in total",
    unread: "could not be read",
    costHead: "Pictures and cost per model",
    costNote: "Cost is an estimate: list price per picture plus reading the order and inspecting the picture. The credit above is the real figure.",
    model: "Model",
    perPic: "Per picture",
    today: "Today",
    total: "All time",
    limit: "Daily limit",
    pics: (n: number) => `${n} pics`,
    resets: "Limits reset at 00:00 JST.",
    save: "Save limits",
    saved: "Saved.",
    notSaved: "Could not save.",
    rate: (r: number, src: string) => `Yen at ¥${r.toFixed(1)} per $1 (${src === "fixed" ? "fixed rate" : src}).`,
    none: "No published specimens yet.",
    hidden: "hidden",
    show: "Show",
    hide: "Hide",
    more: "More",
    viewGuide: "In the field guide",
    viewAll: "Everything drawn",
    listed: "in the guide",
    unlisted: "not published",
    missed: (n: number) => `missed ${n}`,
    drawnOk: "drawn as ordered",
    tabs: { overview: "Overview", history: "History", specimens: "Specimens" },
    allTime: "All time",
    orders: "orders",
    estCost: "estimated cost",
    budget: "Daily budget",
    budgetNote: "limit × price per picture",
    byMonth: "By month (tap a month for its days)",
    noHistory: "No orders yet.",
    day: "Day",
    month: "Month",
    sum: "Total",
  },
  ja: {
    lang: "English",
    password: "パスワード",
    open: "開く",
    reload: "再読み込み",
    lock: "ログアウト",
    title: (n: number) => `管理画面 · 標本 ${n} 点`,
    msg: {
      wrong: "パスワードが違います。",
      slow: "試行回数が多すぎます。1時間後にもう一度どうぞ。",
      off: "管理画面は無効です(ADMIN_PASSWORD が未設定)。",
      storage: "データベースのエラーです。",
      change: "変更できませんでした。",
    },
    credit: "AI Gateway のクレジット",
    left: "残り",
    usedTotal: "累計使用",
    unread: "取得できませんでした",
    costHead: "モデルごとの枚数と費用",
    costNote: "費用は目安です(1枚あたりの公開価格+注文の読み取りと検品の分)。実際の金額は上のクレジットで確認できます。",
    model: "モデル",
    perPic: "1枚あたり",
    today: "今日",
    total: "累計",
    limit: "1日の上限",
    pics: (n: number) => `${n}枚`,
    resets: "上限は日本時間0時にリセットされます。",
    save: "上限を保存",
    saved: "保存しました。",
    notSaved: "保存できませんでした。",
    rate: (r: number, src: string) => `円換算:1ドル=${r.toFixed(1)}円(${src === "fixed" ? "固定レート" : src})`,
    none: "公開された標本はまだありません。",
    hidden: "非表示",
    show: "表示する",
    hide: "非表示にする",
    more: "さらに表示",
    viewGuide: "図鑑に載っているもの",
    viewAll: "生成したものすべて",
    listed: "図鑑に掲載中",
    unlisted: "未掲載",
    missed: (n: number) => `描き間違い ${n} 件`,
    drawnOk: "注文どおり描けた",
    tabs: { overview: "概要", history: "履歴", specimens: "標本" },
    allTime: "これまでの合計",
    orders: "件",
    estCost: "費用の目安",
    budget: "1日の予算",
    budgetNote: "上限 × 1枚あたり",
    byMonth: "月別(月を押すと日別が開きます)",
    noHistory: "まだ注文はありません。",
    day: "日",
    month: "月",
    sum: "合計",
  },
};

/**
 * The back room: costs and daily limits per model, and every published specimen with a switch to hide it from
 * the field guide or show it again. The password is kept in this tab's memory only (gone on reload) and sent as
 * a header, never in a URL.
 */
export default function Admin() {
  const [lang, setLang] = useState<Lang>("en");
  const t = T[lang];
  const [key, setKey] = useState("");
  const [draft, setDraft] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [more, setMore] = useState(false);
  const [msg, setMsg] = useState<Msg>("");
  const [busy, setBusy] = useState<string | null>(null);
  const [models, setModels] = useState<ModelRow[]>([]);
  const [saved, setSaved] = useState<"" | "ok" | "ng">("");
  const [credit, setCredit] = useState<{ balance: number; used: number } | null>(null);
  const [fx, setFx] = useState<{ rate: number; source: string }>({ rate: 150, source: "fixed" });
  const [history, setHistory] = useState<{ days: Count[]; months: Count[] }>({ days: [], months: [] });
  const [tab, setTab] = useState<Tab>("overview");
  const [view, setView] = useState<View>("guide");

  useEffect(() => {
    try {
      const v = localStorage.getItem("ood.lang");
      if (v === "en" || v === "ja") setLang(v);
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("ood.lang", lang);
    } catch {}
  }, [lang]);

  const money = (usd: number) => {
    if (!Number.isFinite(usd)) return "—";
    const yen = usd * fx.rate;
    return `$${usd < 0.1 && usd > 0 ? usd.toFixed(3) : usd.toFixed(2)} / ¥${yen < 10 && yen > 0 ? yen.toFixed(1) : Math.round(yen).toLocaleString()}`;
  };

  const load = useCallback(async (k: string, before?: number, v: View = "guide") => {
    setMsg("");
    const q = new URLSearchParams();
    if (before) q.set("before", String(before));
    if (v === "all") q.set("view", "all");
    const res = await fetch(`/api/admin${q.size ? `?${q}` : ""}`, { headers: { "x-admin-key": k }, cache: "no-store" });
    if (!res.ok) {
      setMsg(res.status === 401 ? "wrong" : res.status === 429 ? "slow" : res.status === 404 ? "off" : "storage");
      if (res.status === 401 || res.status === 404 || res.status === 429) setKey("");
      return;
    }
    const j = (await res.json()) as {
      items: Row[];
      more: boolean;
      models?: ModelRow[];
      credit?: { balance: number; used: number } | null;
      fx?: { rate: number; source: string };
      history?: { days: Count[]; months: Count[] };
    };
    setRows((r) => (before ? [...r, ...j.items] : j.items));
    setMore(j.more);
    if (!before && j.models) {
      setModels(j.models);
      setCredit(j.credit ?? null);
      if (j.fx) setFx(j.fx);
      if (j.history) setHistory(j.history);
    }
    setKey(k);
  }, []);

  async function saveLimits() {
    setSaved("");
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": key },
      body: JSON.stringify({ limits: Object.fromEntries(models.map((m) => [m.key, m.limit])) }),
    });
    setSaved(res.ok ? "ok" : "ng");
  }

  async function toggle(r: Row) {
    setBusy(r.id);
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": key },
      body: JSON.stringify({ id: r.id, hidden: !r.hidden }),
    });
    setBusy(null);
    if (!res.ok) return setMsg("change");
    setRows((list) => list.map((x) => (x.id === r.id ? { ...x, hidden: !r.hidden } : x)));
  }

  const langBtn = (
    <button type="button" onClick={() => setLang(lang === "en" ? "ja" : "en")} lang={lang === "en" ? "ja" : "en"}>
      {t.lang}
    </button>
  );

  if (!key)
    return (
      <div className="admin">
        <div className="win adminWin">
          <header className="titlebar">
            <span>Admin</span>
            <nav>{langBtn}</nav>
          </header>
          <form
            className="adminLogin"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft) load(draft);
            }}
          >
            <label>
              {t.password}
              <input type="password" autoComplete="current-password" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
            </label>
            <button className="primary" type="submit">
              {t.open}
            </button>
            {msg && <p className="error small">{t.msg[msg as Exclude<Msg, "">]}</p>}
          </form>
        </div>
      </div>
    );

  const sum = (f: (m: ModelRow) => number) => models.reduce((a, m) => a + f(m), 0);
  // estimated cost of a day or month from its per-model counts
  const cost = (c: Count) => models.reduce((a, m) => a + Number(c[m.key] ?? 0) * m.usd, 0);

  return (
    <div className="admin">
      <div className="win adminWin">
        <header className="titlebar">
          <span>{t.title(rows.length)}</span>
          <nav>
            {langBtn}
            <button onClick={() => load(key, undefined, view)}>{t.reload}</button>
            <button
              onClick={() => {
                setKey("");
                setRows([]);
                setDraft("");
              }}
            >
              {t.lock}
            </button>
          </nav>
        </header>
        {msg && <p className="error small adminMsg">{t.msg[msg as Exclude<Msg, "">]}</p>}

        <nav className="adminTabs" role="tablist">
          {(["overview", "history", "specimens"] as Tab[]).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              {t.tabs[k]}
            </button>
          ))}
        </nav>

        {tab === "overview" && (
          <>
            <section className="adminCards">
              <div className="adminCard">
                <h2>{t.credit}</h2>
                {credit ? (
                  <>
                    <p>
                      {t.left} <b>{money(credit.balance)}</b>
                    </p>
                    <p>
                      {t.usedTotal} <b>{money(credit.used)}</b>
                    </p>
                  </>
                ) : (
                  <p>{t.unread}</p>
                )}
              </div>
              <div className="adminCard">
                <h2>{t.allTime}</h2>
                <p>
                  <b>
                    {sum((m) => m.total)} {t.orders}
                  </b>
                </p>
                <p>
                  {t.estCost} <b>≈ {money(sum((m) => m.totalUsd))}</b>
                </p>
              </div>
              <div className="adminCard">
                <h2>{t.today}</h2>
                <p>
                  <b>
                    {sum((m) => m.used)} {t.orders}
                  </b>
                </p>
                <p>
                  {t.estCost} <b>≈ {money(sum((m) => m.todayUsd))}</b>
                </p>
              </div>
            </section>
            {models.length > 0 && (
              <section className="adminCost">
                <h2>{t.costHead}</h2>
                <div className="adminTableWrap">
                  <table>
                    <thead>
                      <tr>
                        <th>{t.model}</th>
                        <th>{t.perPic}</th>
                        <th>{t.limit}</th>
                        <th>
                          {t.budget}
                          <small>{t.budgetNote}</small>
                        </th>
                        <th>{t.today}</th>
                        <th>{t.total}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {models.map((m) => (
                        <tr key={m.key}>
                          <th>{m.name}</th>
                          <td>≈ {money(m.usd)}</td>
                          <td>
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              value={m.limit}
                              aria-label={`${m.name} ${t.limit}`}
                              onChange={(e) =>
                                setModels((ms) =>
                                  ms.map((x) => (x.key === m.key ? { ...x, limit: Math.max(0, Math.min(1000, Math.round(Number(e.target.value) || 0))) } : x)),
                                )
                              }
                            />
                          </td>
                          <td>≈ {money(m.limit * m.usd)}</td>
                          <td>
                            {t.pics(m.used)}
                            <small>≈ {money(m.todayUsd)}</small>
                          </td>
                          <td>
                            {t.pics(m.total)}
                            <small>≈ {money(m.totalUsd)}</small>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th>{t.sum}</th>
                        <td />
                        <td>
                          <button className="ghost" onClick={saveLimits}>
                            {t.save}
                          </button>
                        </td>
                        <td>≈ {money(sum((m) => m.limit * m.usd))}</td>
                        <td>
                          {t.pics(sum((m) => m.used))}
                          <small>≈ {money(sum((m) => m.todayUsd))}</small>
                        </td>
                        <td>
                          {t.pics(sum((m) => m.total))}
                          <small>≈ {money(sum((m) => m.totalUsd))}</small>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                {saved && <p className="adminNote">{saved === "ok" ? t.saved : t.notSaved}</p>}
                <p className="adminNote">
                  {t.costNote} {t.rate(fx.rate, fx.source)} {t.resets}
                </p>
              </section>
            )}
          </>
        )}

        {tab === "history" && (
          <section className="adminHistory">
            <h2>{t.byMonth}</h2>
            {history.months.length === 0 && <p className="adminNote">{t.noHistory}</p>}
            {history.months.map((mo, i) => (
              <details key={mo.id} open={i === 0}>
                <summary>
                  <span className="hDate">{`${mo.id.slice(0, 4)}-${mo.id.slice(4, 6)}`}</span>
                  <span className="hModels">{models.map((m) => `${m.name} ${Number(mo[m.key] ?? 0)}`).join(" · ")}</span>
                  <b>
                    {mo.n} {t.orders} ≈ {money(cost(mo))}
                  </b>
                </summary>
                <table>
                  <tbody>
                    {history.days
                      .filter((d) => d.id.startsWith(mo.id))
                      .map((d) => (
                        <tr key={d.id}>
                          <th>{`${d.id.slice(4, 6)}/${d.id.slice(6, 8)}`}</th>
                          {models.map((m) => (
                            <td key={m.key}>
                              <small>{m.name}</small> {Number(d[m.key] ?? 0)}
                            </td>
                          ))}
                          <td>
                            <b>
                              {d.n} {t.orders}
                            </b>{" "}
                            ≈ {money(cost(d))}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </details>
            ))}
            <p className="adminNote">{t.costNote}</p>
          </section>
        )}

        {tab === "specimens" && (
          <>
          <div className="adminView" role="tablist">
            {(["guide", "all"] as View[]).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                className={view === v ? "on" : ""}
                onClick={() => {
                  setView(v);
                  setRows([]);
                  load(key, undefined, v);
                }}
              >
                {v === "guide" ? t.viewGuide : t.viewAll}
              </button>
            ))}
          </div>
          {rows.length === 0 && <p className="adminMsg">{t.none}</p>}
          <ul className="adminGrid">
            {rows.map((r) => (
              <li key={r.id} className={r.hidden || !r.published ? "off" : undefined}>
                <AdminImg id={r.id} k={key} />
                <b>{r.published ? `No.${String(r.number).padStart(4, "0")}` : jst(r.createdAt)}</b>
                <span>{(lang === "ja" ? r.titleJa : r.titleEn) || r.order}</span>
                <span className="tags">
                  <i className={r.published && !r.hidden ? "tag on" : "tag"}>{r.published ? (r.hidden ? t.hidden : t.listed) : t.unlisted}</i>
                  <i className={r.miss > 0 ? "tag miss" : "tag"}>{r.miss > 0 ? t.missed(r.miss) : t.drawnOk}</i>
                  {r.model && <i className="tag">{r.model}</i>}
                </span>
                {r.published && (
                  <button className={r.hidden ? "primary" : "ghost"} disabled={busy === r.id} onClick={() => toggle(r)}>
                    {r.hidden ? t.show : t.hide}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {more && (
            <button className="ghost adminMore" onClick={() => load(key, view === "all" ? rows[rows.length - 1]?.seq : rows[rows.length - 1]?.number, view)}>
              {t.more}
            </button>
          )}
          </>
        )}
      </div>
    </div>
  );
}

/** Fetches the picture with the admin header and shows it from a blob URL (hidden pictures are not public). */
function AdminImg({ id, k }: { id: string; k: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let url = "";
    let live = true;
    fetch(`/api/admin/img/${encodeURIComponent(id)}`, { headers: { "x-admin-key": k } })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (b && live) setSrc((url = URL.createObjectURL(b)));
      });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, k]);
  return src ? <img src={src} alt="" /> : <span className="adminBlank" />;
}
