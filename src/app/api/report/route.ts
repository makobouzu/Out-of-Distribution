import { dbEnabled, increment, patch } from "@/lib/server/firestore";
import { clientIp, json, rateLimited, sameOrigin } from "@/lib/server/guard";

export const runtime = "nodejs";

const HIDE_AT = parseInt(String(process.env.REPORTS_TO_HIDE ?? "").replace(/\D/g, ""), 10) || 3;

/** A visitor reports a specimen. After HIDE_AT reports it leaves the field guide (the document stays for review). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  if (!dbEnabled()) return json({ error: "offline" }, 503);
  if (rateLimited(`rep:${clientIp(req)}`, 5, 60 * 60 * 1000)) return json({ error: "slow_down" }, 429);
  let id = "";
  try {
    const b = (await req.json()) as { id?: unknown };
    id = typeof b.id === "string" && /^[\w-]{6,20}$/.test(b.id) ? b.id : "";
  } catch {}
  if (!id) return json({ error: "bad_request" }, 400);
  try {
    const n = await increment("specimens", id, "reports", 1, true);
    if (n >= HIDE_AT) await patch("specimens", id, { hidden: true }, ["listed"]);
    return json({ ok: true });
  } catch (e) {
    console.error("report", e);
    return json({ error: "upstream" }, 502);
  }
}
