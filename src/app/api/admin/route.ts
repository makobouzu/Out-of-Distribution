import { dbEnabled, get, listDesc, patch } from "@/lib/server/firestore";
import { adminHeaders, checkAdmin } from "@/lib/server/admin";
import { sameOrigin } from "@/lib/server/guard";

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
    return out({ items, more: rows.length > PAGE });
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
  try {
    const b = (await req.json()) as { id?: unknown; hidden?: unknown };
    id = typeof b.id === "string" && /^[\w-]{6,20}$/.test(b.id) ? b.id : "";
    hidden = typeof b.hidden === "boolean" ? b.hidden : null;
  } catch {}
  if (!id || hidden === null) return out({ error: "bad_request" }, 400);
  try {
    const d = await get("specimens", id);
    if (!d || typeof d.number !== "number") return out({ error: "not_found" }, 404);
    if (hidden) await patch("specimens", id, { hidden: true }, ["listed"]);
    else await patch("specimens", id, { hidden: false, listed: d.number });
    return out({ ok: true, hidden });
  } catch (e) {
    console.error("admin set", e);
    return out({ error: "upstream" }, 502);
  }
}
