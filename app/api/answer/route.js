import { answer } from "../../../lib/game/index.js";
import { currentPlayer } from "../../../lib/auth.js";
import { jsonBody, ok, err } from "../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req) {
  const { code, answer: value, question } = await jsonBody(req);
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const valid = typeof value === "string"
    ? value.trim().length > 0 && value.trim().length <= 120
    : Number.isInteger(value);
  if (!code || !valid) return err("code and answer required");
  return answer(code, player.name, value, question) ? ok({ ok: true }) : err("cannot answer", 400);
}
