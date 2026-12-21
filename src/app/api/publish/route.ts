import type { Condition } from "@/lib/types";
import { missCount } from "@/lib/types";
import { dbEnabled, get, increment, patch } from "@/lib/server/firestore";
import { clientIp, hashClaim, json, rateLimited, sameOrigin } from "@/lib/server/guard";
import { timingSafeEqual } from "node:crypto";
import { modelById } from "@/lib/models";

export const runtime = "nodejs";

/**
 * Adds a draft to the field guide.
 * Body: { id, claim, human: (boolean|null)[] } — `human` holds the visitor's verdict per condition where they disagreed.
 * Only the browser that made the draft holds the claim. Only pictures that missed at least one condition are accepted.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  if (!dbEnabled()) return json({ error: "offline" }, 503);
  if (rateLimited(`pub:${clientIp(req)}`, 10, 10 * 60 * 1000)) return json({ error: "slow_down" }, 429);

  let body: { id?: unknown; claim?: unknown; human?: unknown; extra?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const id = typeof body.id === "string" && /^[\w-]{6,20}$/.test(body.id) ? body.id : "";
  const claim = typeof body.claim === "string" && body.claim.length < 64 ? body.claim : "";
  if (!id || !claim) return json({ error: "bad_request" }, 400);

  const doc = await get("specimens", id);
  if (!doc || typeof doc.claimHash !== "string") return json({ error: "not_found" }, 404);
  const a = Buffer.from(hashClaim(claim));
  const b = Buffer.from(doc.claimHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return json({ error: "forbidden" }, 403);
  if (typeof doc.number === "number") return json({ number: doc.number });

  const human = Array.isArray(body.human) ? body.human : [];
  const conditions = ((doc.conditions as Condition[]) ?? []).map((c, i) => {
    const h = human[i];
    return typeof h === "boolean" && h !== c.judge ? { ...c, human: h } : { ...c, human: undefined };
  });
  // Up to 3 lines the visitor added (indices into the lines /api/line prepared and checked).
  const lines = Array.isArray(doc.extraLines) ? (doc.extraLines as { en: string; ja: string }[]) : [];
  const picked = [...new Set((Array.isArray(body.extra) ? body.extra : []).filter((x): x is number => Number.isInteger(x) && x >= 0 && x < lines.length))].slice(0, 3);
  for (const i of picked) conditions.push({ en: lines[i].en, ja: lines[i].ja, judge: true, human: false, added: true });
  const miss = missCount(conditions);
  if (miss < 1) return json({ error: "drawn" }, 400);

  const number = await increment("counters", "specimens", "n");
  const m = modelById(doc.model);
  await patch(
    "specimens",
    id,
    { conditions, miss, number, listed: number, ...(m ? { [`lm_${m.key}`]: number } : {}), publishedAt: new Date() },
    ["expireAt", "extraLines"],
  );
  await patch("images", id, {}, ["expireAt"]);
  return json({ number });
}
