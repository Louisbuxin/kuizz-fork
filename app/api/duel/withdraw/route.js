import { withdrawDuel } from "../../../../lib/game/index.js";
import { currentPlayer } from "../../../../lib/auth.js";
import { jsonBody, ok, err } from "../../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req) {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const { to } = await jsonBody(req);
  if (typeof to !== "string" || !to.trim()) return err("player required");
  return (await withdrawDuel(player.name, to)) ? ok({ ok: true }) : err("cannot cancel this challenge", 400);
}
