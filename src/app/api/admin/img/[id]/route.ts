import { dbEnabled, get } from "@/lib/server/firestore";
import { adminHeaders, checkAdmin } from "@/lib/server/admin";

export const runtime = "nodejs";

/** The picture of any specimen, hidden ones included, for the admin page only. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if ((await checkAdmin(req)) !== "ok" || !dbEnabled() || !/^[\w-]{6,20}$/.test(id)) return new Response(null, { status: 404, headers: adminHeaders });
  try {
    const d = await get("images", id);
    if (!d || typeof d.data !== "string") return new Response(null, { status: 404, headers: adminHeaders });
    const mime = d.mime === "image/png" || d.mime === "image/webp" ? d.mime : "image/jpeg";
    return new Response(new Uint8Array(Buffer.from(d.data, "base64")), {
      headers: { "Content-Type": mime, "X-Content-Type-Options": "nosniff", ...adminHeaders, "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response(null, { status: 502, headers: adminHeaders });
  }
}
