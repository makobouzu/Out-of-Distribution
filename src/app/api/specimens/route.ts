import { dbEnabled, get, listDesc } from "@/lib/server/firestore";
import { toPublic } from "@/lib/server/specimens";
import { json } from "@/lib/server/guard";

export const runtime = "nodejs";

const PAGE = 6;

/** GET ?before=<number> → a page of the field guide, newest first. GET ?id=<id> → one specimen. */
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
    const before = Number(url.searchParams.get("before"));
    const rows = await listDesc("specimens", "listed", PAGE + 1, Number.isFinite(before) && before > 0 ? before : undefined);
    const items = rows.map(toPublic).filter(Boolean).slice(0, PAGE);
    return cached({ items, more: rows.length > PAGE });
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
