import { dbEnabled, get, listDesc, patch, upsert } from "@/lib/server/firestore";
import { adminHeaders, checkAdmin } from "@/lib/server/admin";
import { sameOrigin } from "@/lib/server/guard";
import { LISTED_FIELDS, MODELS, TEXT_USD, modelById } from "@/lib/models";
import { credits } from "@/lib/server/gateway";
import { limitFor, modelLimits, today } from "@/lib/server/guard";

export const runtime = "nodejs";

const PAGE = 24;
const out = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...adminHeaders } });

function gate(req: Request) {
  const a = checkAdmin(req);
  if (a === "off") return out({ error: "not_found" }, 404);
  if (a === "slow") return out({ error: "slow_down" }, 429);
  if (a === "denied") return out({ error: "denied" }, 401);
  if (!dbEnabled()) return out({ error: "offline" }, 503);
  return null;
}

/** GET ?before=<number> → every published specimen (shown and hidden), newest first. */
export async function GET(req: Request) {
  const g = gate(req);
  if (g) return g;
  const before = Number(new URL(req.url).searchParams.get("before"));
  try {
    const rows = await listDesc("specimens", "number", PAGE + 1, Number.isFinite(before) && before > 0 ? before : undefined);
    const items = (rows as Record<string, unknown>[]).slice(0, PAGE).map((d) => ({
      id: String(d.id),
      number: Number(d.number),
      order: String(d.order ?? ""),
      titleEn: String(d.titleEn ?? ""),
      hidden: d.hidden === true || typeof d.listed !== "number",
      publishedAt: String(d.publishedAt ?? ""),
    }));
    if (before) return out({ items, more: rows.length > PAGE });
    const [limits, day, all, credit] = await Promise.all([
      modelLimits(true),
      get("counters", `day-${today()}`),
      get("counters", "models"),
      credits(req.headers.get("x-vercel-oidc-token")),
    ]);
    const models = MODELS.map((m) => {
      const used = Number(day?.[m.key] ?? 0);
      const total = Number(all?.[`${m.key}_n`] ?? 0);
      return {
        key: m.key,
        name: m.name,
        limit: limitFor(limits, m.key),
        used,
        total,
        usd: m.usd,
        todayUsd: used * (m.usd + TEXT_USD),
        totalUsd: total * (m.usd + TEXT_USD),
      };
    });
    return out({ items, more: rows.length > PAGE, models, credit });
  } catch (e) {
    console.error("admin list", e);
    return out({ error: "upstream" }, 502);
  }
}

/** POST {id, hidden} → hide a specimen from the field guide, or show it again. Nothing is deleted. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return out({ error: "forbidden" }, 403);
  const g = gate(req);
  if (g) return g;
  let id = "", hidden: boolean | null = null;
  let limits: Record<string, number> | null = null;
  try {
    const b = (await req.json()) as { id?: unknown; hidden?: unknown; limits?: unknown };
    if (b.limits && typeof b.limits === "object") {
      limits = {};
      for (const m of MODELS) {
        const v = Number((b.limits as Record<string, unknown>)[m.key]);
        if (Number.isInteger(v) && v >= 0 && v <= 1000) limits[m.key] = v;
      }
    }
    id = typeof b.id === "string" && /^[\w-]{6,20}$/.test(b.id) ? b.id : "";
    hidden = typeof b.hidden === "boolean" ? b.hidden : null;
  } catch {}
  if (limits) {
    try {
      await upsert("settings", "limits", limits);
      await modelLimits(true);
      return out({ ok: true, limits });
    } catch (e) {
      console.error("admin limits", e);
      return out({ error: "upstream" }, 502);
    }
  }
  if (!id || hidden === null) return out({ error: "bad_request" }, 400);
  try {
    const d = await get("specimens", id);
    if (!d || typeof d.number !== "number") return out({ error: "not_found" }, 404);
    const m = modelById(d.model);
    if (hidden) await patch("specimens", id, { hidden: true }, ["listed", ...LISTED_FIELDS]);
    else await patch("specimens", id, { hidden: false, listed: d.number, ...(m ? { [`lm_${m.key}`]: d.number } : {}) });
    return out({ ok: true, hidden });
  } catch (e) {
    console.error("admin set", e);
    return out({ error: "upstream" }, 502);
  }
}
