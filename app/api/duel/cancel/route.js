import { cancelDuel } from "../../../../lib/game/index.js";
import { currentPlayer } from "../../../../lib/auth.js";
import { jsonBody, ok, err } from "../../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req) {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const { code } = await jsonBody(req);
  return cancelDuel(code, player.name) ? ok({ ok: true }) : err("cannot cancel this duel", 400);
}
