import { dbEnabled, get } from "@/lib/server/firestore";

export const runtime = "nodejs";

const MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Serves a specimen picture. Images never change, so the CDN may keep them for a long time. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!dbEnabled() || !/^[\w-]{6,20}$/.test(id)) return new Response(null, { status: 404 });
  try {
    const d = await get("images", id);
    if (!d || typeof d.data !== "string") return new Response(null, { status: 404 });
    const mime = typeof d.mime === "string" && MIMES.has(d.mime) ? d.mime : "image/jpeg";
    return new Response(new Uint8Array(Buffer.from(d.data, "base64")), {
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
