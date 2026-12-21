import type { Condition } from "@/lib/types";
import { dbEnabled, get, patch } from "@/lib/server/firestore";
import { clientIp, hashClaim, json, rateLimited, sameOrigin } from "@/lib/server/guard";
import { GatewayError, line } from "@/lib/server/gateway";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

/**
 * A visitor adds something the picture got wrong. Body: { id, claim, text }.
 * The note is rewritten into a bilingual requirement (marked missed) and kept on the draft until publish.
 * Returns { i, en, ja }, where i is the index to send with publish.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  if (!dbEnabled()) return json({ error: "offline" }, 503);
  if (rateLimited(`line:${clientIp(req)}`, 12, 10 * 60 * 1000)) return json({ error: "slow_down" }, 429);

  let body: { id?: unknown; claim?: unknown; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const id = typeof body.id === "string" && /^[\w-]{6,20}$/.test(body.id) ? body.id : "";
  const claim = typeof body.claim === "string" && body.claim.length < 64 ? body.claim : "";
  const text = typeof body.text === "string" ? body.text.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) : "";
  if (!id || !claim || !text) return json({ error: "bad_request" }, 400);

  const doc = await get("specimens", id);
  if (!doc || typeof doc.claimHash !== "string") return json({ error: "not_found" }, 404);
  const a = Buffer.from(hashClaim(claim)), b = Buffer.from(doc.claimHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return json({ error: "forbidden" }, 403);
  if (typeof doc.number === "number") return json({ error: "published" }, 409);
  const lines = Array.isArray(doc.extraLines) ? (doc.extraLines as { en: string; ja: string }[]) : [];
  if (lines.length >= 8) return json({ error: "slow_down" }, 429);

  try {
    const l = await line(text, String(doc.order ?? ""), (doc.conditions as Condition[]) ?? [], req.headers.get("x-vercel-oidc-token"));
    if (!l) return json({ error: "rejected" }, 422);
    await patch("specimens", id, { extraLines: [...lines, l] });
    return json({ i: lines.length, ...l });
  } catch (e) {
    return json({ error: e instanceof GatewayError ? e.message : "upstream" }, 502);
  }
}
