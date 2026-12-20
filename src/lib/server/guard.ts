import { createHash, randomBytes } from "node:crypto";
import { dbEnabled, increment } from "./firestore";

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
let localDay = "";
let localCount = 0;

/** Counts one picture against today's limit (UTC). Returns false when the limit is reached. */
export async function withinDailyLimit() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  if (dbEnabled()) {
    try {
      return (await increment("counters", `day-${day}`, "n")) <= DAILY_LIMIT;
    } catch (e) {
      console.error("daily counter", e);
    }
  }
  if (day !== localDay) {
    localDay = day;
    localCount = 0;
  }
  return ++localCount <= DAILY_LIMIT;
}

export const newId = () => randomBytes(9).toString("base64url");
export const newClaim = () => randomBytes(18).toString("base64url");
export const hashClaim = (c: string) => createHash("sha256").update(c).digest("base64url");

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
