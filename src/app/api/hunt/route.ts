import { cardById } from "@/lib/cards";
import type { HuntEvent } from "@/lib/types";
import { create, dbEnabled, increment } from "@/lib/server/firestore";
import { missCount } from "@/lib/types";
import { DEFAULT_MODEL, modelByKey } from "@/lib/models";
import { GatewayError, JUDGE_MODEL, draw, inspect, plan } from "@/lib/server/gateway";
import { clientIp, hashClaim, json, newClaim, newId, rateLimited, sameOrigin, withinDailyLimit } from "@/lib/server/guard";

export const runtime = "nodejs";
export const maxDuration = 90;

const MAX_ORDER = 200;
const MAX_STORED_B64 = 1_000_000; // a Firestore document holds at most 1 MiB

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  if (rateLimited(`hunt:${clientIp(req)}`, 8, 10 * 60 * 1000)) return json({ error: "slow_down" }, 429);

  let body: { order?: unknown; card?: unknown; remixOf?: unknown; model?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const order = typeof body.order === "string" ? body.order.replace(/\s+/g, " ").trim() : "";
  if (order.length < 4 || order.length > MAX_ORDER) return json({ error: "bad_order" }, 400);
  const card = typeof body.card === "string" && cardById(body.card) ? body.card : undefined;
  const model = modelByKey(body.model) ?? modelByKey(DEFAULT_MODEL)!;
  const remixOf = typeof body.remixOf === "string" && /^[\w-]{6,20}$/.test(body.remixOf) ? body.remixOf : undefined;

  const allowed = await withinDailyLimit(model.key);
  if (allowed !== "ok") return json({ error: allowed === "model" ? "model_closed" : "closed_today" }, 429);

  const oidc = req.headers.get("x-vercel-oidc-token");
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (e: HuntEvent) => ctrl.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      try {
        const p = await plan(order, oidc);
        send({ type: "plan", titleEn: p.titleEn, titleJa: p.titleJa, conditions: p.conditions });

        const img = await draw(p.prompt, model, oidc);
        const checked = await inspect(img, p.conditions, oidc); // also screens the picture before anyone sees it
        send({ type: "image", src: `data:${img.mime};base64,${img.b64}`, model: model.id });
        send({ type: "judge", conditions: checked });

        // per-model tally: every inspected picture counts, missed or not, so the miss rates can be compared
        if (dbEnabled()) {
          const missed = checked.some((c) => c.judge !== true);
          Promise.all([
            increment("counters", "models", `${model.key}_n`),
            missed ? increment("counters", "models", `${model.key}_miss`) : null,
          ]).catch((e) => console.error("tally", e));
        }

        if (!dbEnabled() || img.b64.length > MAX_STORED_B64) return send({ type: "done", storable: false });

        // Saved as an unlisted draft; it only enters the field guide when the visitor publishes it.
        // If storage fails the visitor still sees the picture and the verdict.
        const id = newId();
        const claim = newClaim();
        // Every picture is kept (unlisted until published) so the admin page can look back over all of them.
        try {
        await create("images", id, { data: { __bytes: img.b64 }, mime: img.mime });
        await create("specimens", id, {
          order,
          prompt: p.prompt,
          card,
          remixOf,
          titleEn: p.titleEn,
          titleJa: p.titleJa,
          conditions: checked,
          model: model.id,
          modelKey: model.key,
          judgeModel: JUDGE_MODEL,
          createdAt: new Date(),
          claimHash: hashClaim(claim),
          seq: Date.now(),
          judgedMiss: missCount(checked),
        });
        } catch (e) {
          console.error("hunt storage", e);
          return send({ type: "done", storable: false });
        }
        send({ type: "done", id, claim, storable: true });
      } catch (e) {
        console.error("hunt failed", e instanceof GatewayError ? e.code : e);
        send({ type: "error", code: e instanceof GatewayError ? e.code : "upstream" });
      } finally {
        ctrl.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
