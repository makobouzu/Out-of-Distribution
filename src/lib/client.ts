import type { HuntEvent, Specimen } from "./types";

export async function hunt(body: { order: string; card?: string; remixOf?: string; model?: string }, onEvent: (e: HuntEvent) => void, signal?: AbortSignal) {
  const res = await fetch("/api/hunt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    onEvent({ type: "error", code: j.error ?? "default" });
    return;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let ended = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        const e = JSON.parse(line) as HuntEvent;
        if (e.type === "done" || e.type === "error") ended = true;
        onEvent(e);
      } catch {}
    }
    if (done) break;
  }
  if (!ended) onEvent({ type: "error", code: "default" });
}

/** Rewrites a visitor's note about what went wrong into a checklist line (both languages). */
export async function addLine(id: string, claim: string, text: string) {
  const res = await fetch("/api/line", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, claim, text }),
  });
  const j = (await res.json().catch(() => ({}))) as { i?: number; en?: string; ja?: string; error?: string };
  if (!res.ok || typeof j.i !== "number" || !j.en) throw new Error(j.error ?? "default");
  return { i: j.i, en: j.en, ja: j.ja || j.en };
}

export async function publish(id: string, claim: string, human: (boolean | null)[], extra: number[] = []) {
  const res = await fetch("/api/publish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, claim, human, extra }),
  });
  const j = (await res.json().catch(() => ({}))) as { number?: number; error?: string };
  if (!res.ok || typeof j.number !== "number") throw new Error(j.error ?? "default");
  return j.number;
}

export type Page = { items: Specimen[]; more?: boolean; total?: number; offline?: boolean };

/**
 * The field-guide list is cached at the edge for a few seconds. Right after this visitor adds a specimen, their
 * requests carry a one-off key so they see it at once (for the next few minutes, on this tab only).
 */
const FRESH_KEY = "ood.fresh";
export function markFresh() {
  try {
    sessionStorage.setItem(FRESH_KEY, String(Date.now()));
  } catch {}
}
function freshParam(q: URLSearchParams) {
  try {
    const t = Number(sessionStorage.getItem(FRESH_KEY));
    if (t && Date.now() - t < 5 * 60_000) q.set("fresh", String(t));
  } catch {}
}

export async function listPage(before?: number, model?: string): Promise<Page> {
  const q = new URLSearchParams();
  if (before) q.set("before", String(before));
  if (model) q.set("model", model);
  freshParam(q);
  const res = await fetch(`/api/specimens${q.size ? `?${q}` : ""}`);
  if (!res.ok) throw new Error("default");
  return res.json();
}

export type ModelStat = { key: string; n: number; miss: number; left: number };
export async function getStats(): Promise<ModelStat[]> {
  const q = new URLSearchParams({ stats: "1" });
  freshParam(q);
  const res = await fetch(`/api/specimens?${q}`);
  if (!res.ok) return [];
  return ((await res.json()) as { stats?: ModelStat[] }).stats ?? [];
}

export async function getOne(id: string): Promise<Specimen | null> {
  const res = await fetch(`/api/specimens?id=${encodeURIComponent(id)}`);
  if (!res.ok) return null;
  return ((await res.json()) as { item: Specimen }).item;
}

/**
 * Pictures go through Vercel's image optimisation: resized (384 px for the grid, 828 px for a page), converted to WebP
 * and cached at the edge, so the field guide stays quick as it grows. The original lives at /api/img/<id>.
 */
export const imgSrc = (id: string, w: 384 | 828 = 828) =>
  `/_next/image?url=${encodeURIComponent(`/api/img/${encodeURIComponent(id)}`)}&w=${w}&q=75`;
