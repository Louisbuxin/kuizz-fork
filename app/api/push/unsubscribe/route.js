import { currentPlayer } from "../../../../lib/auth.js";
import { getPushStore } from "../../../../lib/store/push.js";
import { jsonBody, ok, err } from "../../_util.js";

export async function POST(req) {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const { endpoint } = await jsonBody(req);
  if (!endpoint) return err("endpoint required");
  const store = await getPushStore();
  await store.remove(player.name, String(endpoint));
  return ok({ ok: true });
}
