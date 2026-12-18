import { respondDuel } from "../../../../lib/game/index.js";
import { currentPlayer } from "../../../../lib/auth.js";
import { rateLimit } from "../../../../lib/rate-limit.js";
import { jsonBody, ok, err } from "../../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req) {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const limited = rateLimit(req, "duel-respond", 60);
  if (!limited.ok) return err("too many requests", 429, { "Retry-After": String(limited.retryAfter) });
  const { from, accept } = await jsonBody(req);
  try {
    const room = await respondDuel(from, player.name, Boolean(accept));
    if (!room && accept) return err("challenge not found or expired", 404);
    return ok({ ok: true, code: room?.code, declined: !accept });
  } catch (e) {
    return err(e.message, e.status ?? 400);
  }
}
