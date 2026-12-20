"use client";

import { useCallback, useEffect, useState } from "react";

type Row = { id: string; number: number; order: string; titleEn: string; hidden: boolean; publishedAt: string };
type ModelRow = { key: string; name: string; limit: number; used: number; total: number; usd: number; todayUsd: number; totalUsd: number };
const usd = (n: number) => (Number.isFinite(n) ? `$${n.toFixed(2)}` : "—");

/**
 * The back room: every published specimen, with a switch to hide it from the field guide or show it again.
 * The password is kept in this tab's memory only (gone on reload) and sent as a header, never in a URL.
 */
export default function Admin() {
  const [key, setKey] = useState("");
  const [draft, setDraft] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [more, setMore] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [models, setModels] = useState<ModelRow[]>([]);
  const [saved, setSaved] = useState("");
  const [credit, setCredit] = useState<{ balance: number; used: number } | null>(null);

  const load = useCallback(async (k: string, before?: number) => {
    setMsg("");
    const res = await fetch(`/api/admin${before ? `?before=${before}` : ""}`, { headers: { "x-admin-key": k }, cache: "no-store" });
    if (!res.ok) {
      setMsg(res.status === 401 ? "Wrong password." : res.status === 429 ? "Too many tries. Wait an hour." : res.status === 404 ? "Admin is off (ADMIN_PASSWORD not set)." : "Storage error.");
      if (res.status === 401 || res.status === 404 || res.status === 429) setKey("");
      return;
    }
    const j = (await res.json()) as { items: Row[]; more: boolean; models?: ModelRow[]; credit?: { balance: number; used: number } | null };
    if (!before && j.models) {
      setModels(j.models);
      setCredit(j.credit ?? null);
    }
    setRows((r) => (before ? [...r, ...j.items] : j.items));
    setMore(j.more);
    setKey(k);
  }, []);

  async function saveLimits() {
    setSaved("");
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": key },
      body: JSON.stringify({ limits: Object.fromEntries(models.map((m) => [m.key, m.limit])) }),
    });
    setSaved(res.ok ? "Saved." : "Could not save.");
  }

  async function toggle(r: Row) {
    setBusy(r.id);
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": key },
      body: JSON.stringify({ id: r.id, hidden: !r.hidden }),
    });
    setBusy(null);
    if (!res.ok) return setMsg("Could not change it.");
    setRows((list) => list.map((x) => (x.id === r.id ? { ...x, hidden: !r.hidden } : x)));
  }

  if (!key)
    return (
      <div className="admin">
        <div className="win adminWin">
          <header className="titlebar"><span>Admin</span></header>
          <form
            className="adminLogin"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft) load(draft);
            }}
          >
            <label>
              Password
              <input type="password" autoComplete="current-password" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
            </label>
            <button className="primary" type="submit">Open</button>
            {msg && <p className="error small">{msg}</p>}
          </form>
        </div>
      </div>
    );

  return (
    <div className="admin">
      <div className="win adminWin">
        <header className="titlebar">
          <span>Admin · {rows.length} specimens</span>
          <nav>
            <button onClick={() => load(key)}>Reload</button>
            <button onClick={() => { setKey(""); setRows([]); setDraft(""); }}>Lock</button>
          </nav>
        </header>
        {msg && <p className="error small adminMsg">{msg}</p>}
        {models.length > 0 && (
          <section className="adminLimits">
            <b>
              AI Gateway credit: {credit ? `${usd(credit.balance)} left · ${usd(credit.used)} used in total` : "could not be read"}
            </b>
            <b>Pictures per model per day (resets 00:00 JST) · estimated cost per picture includes reading and inspection</b>
            {models.map((m) => (
              <label key={m.key}>
                <span>{m.name}</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={m.limit}
                  onChange={(e) => setModels((ms) => ms.map((x) => (x.key === m.key ? { ...x, limit: Math.max(0, Math.min(1000, Math.round(Number(e.target.value) || 0))) } : x)))}
                />
                <small>
                  today {m.used} ≈ {usd(m.todayUsd)} · all {m.total} ≈ {usd(m.totalUsd)} · ≈{usd(m.usd)}/pic
                </small>
              </label>
            ))}
            <button className="ghost" onClick={saveLimits}>Save limits</button>
            {saved && <small>{saved}</small>}
          </section>
        )}
        {rows.length === 0 && <p className="adminMsg">No published specimens yet.</p>}
        <ul className="adminGrid">
          {rows.map((r) => (
            <li key={r.id} className={r.hidden ? "off" : undefined}>
              <AdminImg id={r.id} k={key} />
              <b>No.{String(r.number).padStart(4, "0")} {r.hidden ? "· hidden" : ""}</b>
              <span>{r.titleEn || r.order}</span>
              <button className={r.hidden ? "primary" : "ghost"} disabled={busy === r.id} onClick={() => toggle(r)}>
                {r.hidden ? "Show" : "Hide"}
              </button>
            </li>
          ))}
        </ul>
        {more && (
          <button className="ghost adminMore" onClick={() => load(key, rows[rows.length - 1]?.number)}>
            More
          </button>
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
