import { createHash, randomBytes } from "node:crypto";
import { dbEnabled, get, increment } from "./firestore";

/** Requests must come from this site's own pages (blocks other sites from spending the image budget). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const clientIp = (req: Request) =>
  (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";

// Per-instance sliding window. Serverless instances do not share memory, so this is a first line only;
// the daily cap below (Firestore) is the real ceiling. See README for Vercel Firewall rate limiting.
const hits = new Map<string, number[]>();
export function rateLimited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return true;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return false;
}

const DAILY_LIMIT = parseInt(String(process.env.DAILY_LIMIT ?? "").replace(/\D/g, ""), 10) || 300;
// ---- daily limits ----------------------------------------------------------------------------------
// The day runs on Japan time (resets at 00:00 JST). DAILY_LIMIT caps all models together; each model also has
// its own cap, set on the admin page (Firestore settings/limits), DEFAULT_MODEL_LIMIT when not set.
export const DEFAULT_MODEL_LIMIT = 10;
export const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replace(/-/g, "");

let limitsCache: { at: number; v: Record<string, number> } | null = null;
export async function modelLimits(fresh = false): Promise<Record<string, number>> {
  if (!fresh && limitsCache && Date.now() - limitsCache.at < 60_000) return limitsCache.v;
  let v: Record<string, number> = {};
  try {
    const d = dbEnabled() ? await get("settings", "limits") : null;
    if (d) v = Object.fromEntries(Object.entries(d).filter(([k, x]) => k !== "id" && typeof x === "number").map(([k, x]) => [k, x as number]));
  } catch (e) {
    console.error("limits", e);
  }
  limitsCache = { at: Date.now(), v };
  return v;
}
export const limitFor = (limits: Record<string, number>, key: string) => (Number.isFinite(limits[key]) ? limits[key] : DEFAULT_MODEL_LIMIT);

let localDay = "";
const localCount: Record<string, number> = {};

/** Counts one picture against today's limits. Returns "ok", "closed" (all models) or "model" (this model's cap). */
export async function withinDailyLimit(modelKey: string): Promise<"ok" | "closed" | "model"> {
  const day = today();
  const cap = limitFor(await modelLimits(), modelKey);
  if (dbEnabled()) {
    try {
      const month = day.slice(0, 6);
      // the model's own cap first: an order it refuses must not use up the day's total for the other models
      const mine = await increment("counters", `day-${day}`, modelKey);
      if (mine > cap) return "model";
      const [all] = await Promise.all([
        increment("counters", `day-${day}`, "n"),
        // monthly totals, so the admin history stays cheap to read as it grows
        increment("counters", `month-${month}`, "n").catch(() => 0),
        increment("counters", `month-${month}`, modelKey).catch(() => 0),
      ]);
      return all > DAILY_LIMIT ? "closed" : "ok";
    } catch (e) {
      console.error("daily counter", e);
    }
  }
  if (day !== localDay) {
    localDay = day;
    for (const k of Object.keys(localCount)) delete localCount[k];
  }
  localCount[modelKey] = (localCount[modelKey] ?? 0) + 1;
  if (localCount[modelKey] > cap) return "model";
  localCount.n = (localCount.n ?? 0) + 1;
  return localCount.n > DAILY_LIMIT ? "closed" : "ok";
}

export const newId = () => randomBytes(9).toString("base64url");
export const newClaim = () => randomBytes(18).toString("base64url");
export const hashClaim = (c: string) => createHash("sha256").update(c).digest("base64url");

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
