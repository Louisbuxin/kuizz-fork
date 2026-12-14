import { currentPlayer } from "../../../../lib/auth.js";
import { getPushStore } from "../../../../lib/store/push.js";
import { jsonBody, ok, err } from "../../_util.js";

export async function POST(req) {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const sub = await jsonBody(req);
  const endpoint = String(sub?.endpoint || "");
  const keys = sub?.keys ?? {};
  if (!/^https:\/\//.test(endpoint) || !keys.p256dh || !keys.auth) {
    return err("invalid push subscription");
  }
  const store = await getPushStore();
  await store.add(player.name, endpoint, JSON.stringify(sub));
  return ok({ ok: true });
}
