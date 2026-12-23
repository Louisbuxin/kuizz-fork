import { kickParty } from "../../../../lib/game/index.js";
import { currentPlayer } from "../../../../lib/auth.js";
import { jsonBody, ok, err } from "../../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req) {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const { code, username, target } = await jsonBody(req);
  const name = typeof target === "string" ? target : username;
  if (!code || typeof name !== "string" || !name.trim()) return err("code and player required");
  return kickParty(code, player.name, name) ? ok({ ok: true }) : err("cannot kick this player", 400);
}
