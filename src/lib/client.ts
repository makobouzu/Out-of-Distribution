import type { HuntEvent, Specimen } from "./types";

export async function hunt(body: { order: string; card?: string; remixOf?: string }, onEvent: (e: HuntEvent) => void, signal?: AbortSignal) {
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

export async function publish(id: string, claim: string, human: (boolean | null)[]) {
  const res = await fetch("/api/publish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, claim, human }),
  });
  const j = (await res.json().catch(() => ({}))) as { number?: number; error?: string };
  if (!res.ok || typeof j.number !== "number") throw new Error(j.error ?? "default");
  return j.number;
}

export type Page = { items: Specimen[]; more?: boolean; offline?: boolean };

export async function listPage(before?: number): Promise<Page> {
  const res = await fetch(`/api/specimens${before ? `?before=${before}` : ""}`);
  if (!res.ok) throw new Error("default");
  return res.json();
}

export async function getOne(id: string): Promise<Specimen | null> {
  const res = await fetch(`/api/specimens?id=${encodeURIComponent(id)}`);
  if (!res.ok) return null;
  return ((await res.json()) as { item: Specimen }).item;
}

export async function report(id: string) {
  await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
}

export const imgSrc = (id: string) => `/api/img/${encodeURIComponent(id)}`;
