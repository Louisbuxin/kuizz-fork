import { listActiveDuels, pendingDuelChallenges } from "../../../../lib/game/index.js";
import { currentPlayer } from "../../../../lib/auth.js";
import { ok, err } from "../../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const challenges = await pendingDuelChallenges(player.name);
  return ok({ challenges, active: listActiveDuels(player.name) });
}
