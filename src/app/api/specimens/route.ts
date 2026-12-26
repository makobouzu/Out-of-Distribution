import { countWith, dbEnabled, get, listDesc, patch } from "@/lib/server/firestore";
import { MODELS, modelById, modelByKey } from "@/lib/models";
import { limitFor, modelLimits, today } from "@/lib/server/guard";
import { toPublic } from "@/lib/server/specimens";
import { json } from "@/lib/server/guard";

export const runtime = "nodejs";

const PAGE = 12;

/**
 * GET ?before=<number>[&model=<key>] → a page of the field guide, newest first (optionally one model only).
 * GET ?id=<id> → one specimen. GET ?stats=1 → per-model counts: pictures inspected and pictures that missed.
 */
export async function GET(req: Request) {
  if (!dbEnabled()) return json({ items: [], offline: true });
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  try {
    if (id) {
      if (!/^[\w-]{6,20}$/.test(id)) return json({ error: "bad_request" }, 400);
      const d = await get("specimens", id);
      const s = d && toPublic(d);
      return s ? cached({ item: s }) : json({ error: "not_found" }, 404);
    }
    if (url.searchParams.get("stats")) {
      const [c, d, limits] = await Promise.all([get("counters", "models"), get("counters", `day-${today()}`), modelLimits()]);
      const stats = MODELS.map((m) => ({
        key: m.key,
        n: Number(c?.[`${m.key}_n`] ?? 0),
        miss: Number(c?.[`${m.key}_miss`] ?? 0),
        left: Math.max(0, limitFor(limits, m.key) - Number(d?.[m.key] ?? 0)),
      }));
      return cached({ stats });
    }
    const before = Number(url.searchParams.get("before"));
    const model = modelByKey(url.searchParams.get("model"));
    const field = model ? `lm_${model.key}` : "listed";
    const next = Number.isFinite(before) && before > 0;
    const [rows, total] = await Promise.all([
      listDesc("specimens", field, PAGE + 1, next ? before : undefined),
      // how many are on show now: the numbers themselves keep counting past the ones that were taken down
      next || model ? undefined : countWith("specimens", "listed").catch((e) => { console.error("count", e); return undefined; }),
    ]);
    // specimens published before models could be chosen get their per-model index the first time they are listed
    if (!model)
      for (const d of rows as Record<string, unknown>[]) {
        const m = modelById(d.model);
        if (m && typeof d.listed === "number" && typeof d[`lm_${m.key}`] !== "number")
          patch("specimens", String(d.id), { [`lm_${m.key}`]: d.listed }).catch(() => {});
      }
    const items = rows.map(toPublic).filter(Boolean).slice(0, PAGE);
    return cached({ items, more: rows.length > PAGE, total });
  } catch (e) {
    console.error("specimens", e);
    // Storage is misconfigured or down: show the guide as offline rather than an error.
    return json({ items: [], offline: true });
  }
}

// Short shared cache: the guide changes slowly and this keeps Firestore reads low during exhibitions.
const cached = (data: unknown) =>
  new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=0, s-maxage=20, stale-while-revalidate=300" },
  });
