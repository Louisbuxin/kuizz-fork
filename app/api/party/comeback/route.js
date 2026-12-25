import { play } from "../../../../lib/game/index.js";
import { currentPlayer } from "../../../../lib/auth.js";
import { jsonBody, ok, err } from "../../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req) {
  const { code } = await jsonBody(req);
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  return play(code, player.name, "comeback") ? ok({ ok: true }) : err("cannot come back", 400);
}
