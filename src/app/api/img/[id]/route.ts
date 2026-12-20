import { dbEnabled, get } from "@/lib/server/firestore";

export const runtime = "nodejs";

const MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Serves a specimen picture. Cached for an hour, so hiding one from the admin page takes effect within the hour. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!dbEnabled() || !/^[\w-]{6,20}$/.test(id)) return new Response(null, { status: 404 });
  try {
    // A picture hidden by the admin is no longer served publicly.
    const [d, sp] = await Promise.all([get("images", id), get("specimens", id)]);
    if (!sp || sp.hidden === true || typeof sp.listed !== "number") return new Response(null, { status: 404 });
    if (!d || typeof d.data !== "string") return new Response(null, { status: 404 });
    const mime = typeof d.mime === "string" && MIMES.has(d.mime) ? d.mime : "image/jpeg";
    return new Response(new Uint8Array(Buffer.from(d.data, "base64")), {
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
