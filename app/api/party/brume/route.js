import { brumeSecret, play } from "../../../../lib/game/index.js";
import { currentPlayer } from "../../../../lib/auth.js";
import { jsonBody, ok, err } from "../../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MOVES = ["role", "roll", "move", "ferry", "ask", "show", "done", "accuse"];

// The cards of the signed-in player: never part of the shared state.
export async function GET(req) {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const secret = brumeSecret(new URL(req.url).searchParams.get("code"), player.name);
  return secret ? ok({ secret }) : err("not in this game", 404);
}

export async function POST(req) {
  const { code, move, role, suspect, tool, place, card } = await jsonBody(req);
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  if (!MOVES.includes(move)) return err("unknown move");
  return play(code, player.name, move, { role, suspect, tool, place, card }) ? ok({ ok: true }) : err("cannot do that now", 400);
}
