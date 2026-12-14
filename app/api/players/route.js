import { getPlayerStore } from "../../../lib/store/players.js";
import { currentName } from "../../../lib/auth.js";
import { ok, err } from "../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req) {
  const me = await currentName();
  if (!me) return err("not signed in", 401);
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const store = await getPlayerStore();
  const players = (await store.search(q)).filter((p) => p.name !== me);
  return ok({ players });
}
