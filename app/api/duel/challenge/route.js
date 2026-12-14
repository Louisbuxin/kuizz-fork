import { challengeDuel } from "../../../../lib/game/index.js";
import { currentPlayer } from "../../../../lib/auth.js";
import { jsonBody, ok, err } from "../../_util.js";

export async function POST(req) {
  const { to, numQuestions, level } = await jsonBody(req);
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  try {
    await challengeDuel(player.name, to, { numQuestions, level });
    return ok({ ok: true });
  } catch (e) {
    return err(e.message, e.status ?? 400);
  }
}
