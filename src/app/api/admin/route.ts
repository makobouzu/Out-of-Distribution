import { dbEnabled, get, getMany, listDesc, patch, upsert } from "@/lib/server/firestore";
import { adminHeaders, checkAdmin } from "@/lib/server/admin";
import { sameOrigin } from "@/lib/server/guard";
import { LISTED_FIELDS, MODELS, TEXT_USD, modelById } from "@/lib/models";
import { credits } from "@/lib/server/gateway";
import { usdJpy } from "@/lib/server/fx";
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
    // history: the last 62 days one by one, and the last 24 months
    const now = new Date(Date.now() + 9 * 3600_000);
    const dayIds = Array.from({ length: 62 }, (_, i) => `day-${new Date(now.getTime() - i * 86400_000).toISOString().slice(0, 10).replace(/-/g, "")}`);
    const monthIds = Array.from({ length: 24 }, (_, i) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      return `month-${d.toISOString().slice(0, 7).replace("-", "")}`;
    });
    const [limits, day, all, credit, fx, days, months] = await Promise.all([
      modelLimits(true),
      get("counters", `day-${today()}`),
      get("counters", "models"),
      credits(req.headers.get("x-vercel-oidc-token")),
      usdJpy(),
      getMany("counters", dayIds),
      getMany("counters", monthIds),
    ]);
    // counts per model; days from before models could be chosen only hold a total, and those were all FLUX
    const pick = (d: Record<string, unknown>): Record<string, number> => {
      const n = Number(d.n ?? 0);
      const per: Record<string, number> = Object.fromEntries(MODELS.map((m) => [m.key, Number(d[m.key] ?? 0)]));
      const rest = n - Object.values(per).reduce((a, b) => a + b, 0);
      if (rest > 0) per.flux = (per.flux ?? 0) + rest;
      return { n, ...per };
    };
    const dayRows: ({ id: string } & Record<string, number | string>)[] = dayIds.filter((id) => days[id]).map((id) => ({ id: id.slice(4), ...pick(days[id]) }));
    // a month is the larger of its own counter and the sum of its days (monthly counters started later)
    const monthRows = monthIds
      .map((id) => {
        const ym = id.slice(6);
        const fromDays = dayRows.filter((d) => String(d.id).startsWith(ym));
        const sumDays: Record<string, number> = { n: 0 };
        for (const d of fromDays) for (const [k, v] of Object.entries(d)) if (k !== "id") sumDays[k] = (sumDays[k] ?? 0) + Number(v);
        const own: Record<string, number> = months[id] ? pick(months[id]) : { n: 0 };
        const row: Record<string, number> = (own.n ?? 0) >= sumDays.n ? own : sumDays;
        return { id: ym, ...row } as Record<string, number | string>;
      })
      .filter((m) => Number(m.n) > 0);
    const history = { days: dayRows, months: monthRows };
    const models = MODELS.map((m) => {
      const used = Number(day?.[m.key] ?? 0);
      const total = Number(all?.[`${m.key}_n`] ?? 0);
      return {
        key: m.key,
        name: m.name,
        limit: limitFor(limits, m.key),
        used,
        total,
        usd: m.usd + TEXT_USD,
        todayUsd: used * (m.usd + TEXT_USD),
        totalUsd: total * (m.usd + TEXT_USD),
      };
    });
    return out({ items, more: rows.length > PAGE, models, credit, fx, history });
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
